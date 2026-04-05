import { useState, useRef, useCallback, DragEvent } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { useVideos } from '../hooks/useVideos';
import { AnimatedProgressBar } from '../../../components/ui/AnimatedProgressBar';
import { MotionButton } from '../../../components/ui/MotionButton';
import { cn } from '../../../utils/cn';
import { formatFileSize } from '../../../utils/format';
import { scaleIn, shake, transition } from '../../../lib/motion';
import { useReducedMotion } from '../../../hooks/useReducedMotion';

const MAX_SIZE_MB = parseInt(import.meta.env.VITE_MAX_UPLOAD_SIZE_MB as string ?? '500', 10);
const ALLOWED_TYPES = ['video/mp4','video/webm','video/ogg','video/quicktime','video/x-msvideo','video/x-matroska'];

const schema = z.object({
  title: z.string().min(1, 'Title is required').max(256),
  description: z.string().max(2048).optional(),
});
type FormData = z.infer<typeof schema>;

type UploadState = 'idle' | 'uploading' | 'success' | 'error';

export function UploadForm() {
  const { uploadVideo, isUploading, uploadProgress } = useVideos();
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadState, setUploadState] = useState<UploadState>('idle');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion();

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const validate = (file: File): string | null => {
    if (!ALLOWED_TYPES.includes(file.type)) return 'Unsupported type. Allowed: MP4, WebM, MOV, MKV, AVI';
    if (file.size > MAX_SIZE_MB * 1024 * 1024) return `Exceeds ${MAX_SIZE_MB}MB limit`;
    return null;
  };

  const pick = (file: File) => {
    const err = validate(file);
    if (err) { setFileError(err); setSelectedFile(null); }
    else { setFileError(null); setSelectedFile(file); setUploadState('idle'); }
  };

  const onDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) pick(f);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async (data: FormData) => {
    if (!selectedFile) { setFileError('Select a video file'); return; }
    try {
      setUploadState('uploading');
      await uploadVideo(selectedFile, data.title, data.description);
      setUploadState('success');
      setSelectedFile(null);
      reset();
      setTimeout(() => setUploadState('idle'), 3000);
    } catch {
      setUploadState('error');
      setTimeout(() => setUploadState('idle'), 3000);
    }
  };

  const inputCls = (hasError: boolean) => cn(
    'w-full px-4 py-3 rounded-xl bg-surface-tertiary border text-white placeholder-slate-500',
    'focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors',
    hasError ? 'border-red-500' : 'border-slate-600',
  );

  return (
    <motion.div
      initial={!reduced ? { opacity: 0, y: 16 } : undefined}
      animate={{ opacity: 1, y: 0 }}
      transition={transition.page}
      className="max-w-2xl mx-auto p-6"
    >
      <h1 className="text-2xl font-bold text-white mb-6">Upload Video</h1>

      <div className="bg-surface-secondary rounded-2xl p-6 border border-slate-700 space-y-6">

        {/* Drop zone */}
        <motion.div
          animate={fileError && !reduced ? 'shake' : 'rest'}
          variants={shake}
        >
          <motion.div
            animate={dragOver && !reduced ? { scale: 1.01 } : { scale: 1 }}
            transition={transition.snappy}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              'relative border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-200',
              dragOver
                ? 'border-brand-500 bg-brand-900/20 shadow-lg shadow-brand-900/30'
                : selectedFile
                  ? 'border-emerald-600 bg-emerald-900/10'
                  : 'border-slate-600 hover:border-slate-500 hover:bg-surface-tertiary',
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_TYPES.join(',')}
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); }}
            />

            <AnimatePresence mode="wait">
              {selectedFile ? (
                <motion.div
                  key="selected"
                  variants={scaleIn}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="space-y-2"
                >
                  <div className="w-14 h-14 rounded-2xl bg-emerald-900/40 flex items-center justify-center mx-auto">
                    <svg className="w-7 h-7 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className="font-medium text-white">{selectedFile.name}</p>
                  <p className="text-sm text-slate-400">{formatFileSize(selectedFile.size)}</p>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setSelectedFile(null); setUploadState('idle'); }}
                    className="text-xs text-red-400 hover:text-red-300 transition-colors"
                  >
                    Remove
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  variants={scaleIn}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="space-y-3"
                >
                  <motion.div
                    animate={dragOver && !reduced ? { scale: 1.1, rotate: 3 } : { scale: 1, rotate: 0 }}
                    transition={transition.snappy}
                    className="w-14 h-14 rounded-2xl bg-surface-tertiary flex items-center justify-center mx-auto"
                  >
                    <svg className="w-7 h-7 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                  </motion.div>
                  <div>
                    <p className="font-medium text-white">
                      {dragOver ? 'Release to upload' : 'Drop your video here'}
                    </p>
                    <p className="text-sm text-slate-400">or click to browse</p>
                  </div>
                  <p className="text-xs text-slate-500">MP4, WebM, MOV, MKV up to {MAX_SIZE_MB}MB</p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>

        {fileError && (
          <motion.p
            initial={!reduced ? { opacity: 0, x: -6 } : undefined}
            animate={{ opacity: 1, x: 0 }}
            className="text-sm text-red-400 -mt-2"
          >
            {fileError}
          </motion.p>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Title *</label>
            <input {...register('title')} placeholder="Enter video title" className={inputCls(!!errors.title)} />
            {errors.title && <p className="mt-1 text-sm text-red-400">{errors.title.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Description</label>
            <textarea
              {...register('description')}
              rows={3}
              placeholder="Optional description..."
              className="w-full px-4 py-3 rounded-xl bg-surface-tertiary border border-slate-600 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors resize-none"
            />
          </div>

          {/* Animated upload progress */}
          <AnimatePresence>
            {isUploading && (
              <motion.div
                key="progress"
                variants={scaleIn}
                initial="hidden"
                animate="visible"
                exit="exit"
              >
                <AnimatedProgressBar
                  value={uploadProgress}
                  label={`Uploading${uploadProgress === 100 ? ' — queuing...' : '...'}`}
                  color={uploadProgress === 100 ? 'green' : 'blue'}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Success state */}
          <AnimatePresence>
            {uploadState === 'success' && (
              <motion.div
                key="success"
                variants={scaleIn}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="flex items-center gap-3 p-3 bg-emerald-900/30 border border-emerald-700/50 rounded-xl"
              >
                <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <p className="text-sm text-emerald-300 font-medium">Upload complete! Processing has started.</p>
              </motion.div>
            )}
            {uploadState === 'error' && (
              <motion.div
                key="error"
                variants={shake}
                animate="shake"
                className="flex items-center gap-3 p-3 bg-red-900/30 border border-red-700/50 rounded-xl"
              >
                <p className="text-sm text-red-300 font-medium">Upload failed. Please try again.</p>
              </motion.div>
            )}
          </AnimatePresence>

          <MotionButton
            type="submit"
            isLoading={isUploading}
            disabled={!selectedFile}
            className="w-full py-3"
          >
            {isUploading ? `Uploading ${uploadProgress}%...` : 'Upload Video'}
          </MotionButton>
        </form>
      </div>
    </motion.div>
  );
}
