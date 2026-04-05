'use client';

import { useState, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import { uploadReport } from '@/app/actions/report';

type Props = { orderId: string };

type FileState = { file: File; preview: string } | null;

export default function VendorUploadPanel({ orderId }: Props) {
  const [before, setBefore] = useState<FileState>(null);
  const [after,  setAfter]  = useState<FileState>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError]   = useState<string | null>(null);
  const [done,  setDone]    = useState(false);
  const beforeRef = useRef<HTMLInputElement>(null);
  const afterRef  = useRef<HTMLInputElement>(null);

  function handleFile(type: 'before' | 'after', files: FileList | null) {
    if (!files?.[0]) return;
    const file = files[0];
    const preview = URL.createObjectURL(file);
    type === 'before' ? setBefore({ file, preview }) : setAfter({ file, preview });
  }

  async function handleSubmit() {
    if (!before || !after) {
      setError('시공 전·후 사진을 모두 선택해주세요.');
      return;
    }
    setError(null);
    setUploading(true);

    const supabase = createClient();
    const ext = (f: File) => f.name.split('.').pop() ?? 'jpg';

    // Supabase Storage 업로드
    const [beforeUpload, afterUpload] = await Promise.all([
      supabase.storage
        .from('reports')
        .upload(`${orderId}/before.${ext(before.file)}`, before.file, { upsert: true }),
      supabase.storage
        .from('reports')
        .upload(`${orderId}/after.${ext(after.file)}`, after.file, { upsert: true }),
    ]);

    if (beforeUpload.error || afterUpload.error) {
      setError('사진 업로드 중 오류가 발생했습니다. 다시 시도해주세요.');
      setUploading(false);
      return;
    }

    // DB에 경로 저장 + status = 'uploaded'
    const result = await uploadReport({
      orderId,
      beforePhotoPath: beforeUpload.data.path,
      afterPhotoPath:  afterUpload.data.path,
    });

    if (!result.ok) {
      setError(result.error);
    } else {
      setDone(true);
    }
    setUploading(false);
  }

  if (done) {
    return (
      <div className="rounded-2xl bg-green-50 border border-green-200 p-6 text-center">
        <p className="text-2xl mb-2">📸</p>
        <p className="font-semibold text-green-700">사진 업로드 완료!</p>
        <p className="text-sm text-green-600 mt-1">입주민의 승인을 기다리고 있습니다.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-5">
      <h3 className="font-semibold text-gray-800">시공 사진 업로드 (업체용)</h3>

      <div className="grid grid-cols-2 gap-4">
        {(['before', 'after'] as const).map((type) => {
          const state = type === 'before' ? before : after;
          const ref   = type === 'before' ? beforeRef : afterRef;
          const label = type === 'before' ? '시공 전' : '시공 후';

          return (
            <div key={type}>
              <p className="text-xs font-medium text-gray-500 mb-2">{label}</p>
              <button
                type="button"
                onClick={() => ref.current?.click()}
                className={`w-full aspect-video rounded-xl border-2 border-dashed flex flex-col items-center justify-center transition-colors text-sm ${
                  state
                    ? 'border-blue-300 bg-blue-50'
                    : 'border-gray-300 hover:border-blue-300 hover:bg-gray-50'
                }`}
              >
                {state ? (
                  <img
                    src={state.preview}
                    alt={label}
                    className="w-full h-full object-cover rounded-xl"
                  />
                ) : (
                  <>
                    <span className="text-2xl mb-1">📷</span>
                    <span className="text-gray-400">{label} 사진 선택</span>
                  </>
                )}
              </button>
              <input
                ref={ref}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleFile(type, e.target.files)}
              />
            </div>
          );
        })}
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={uploading || !before || !after}
        className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40 transition-colors"
      >
        {uploading ? '업로드 중...' : '사진 제출 완료'}
      </button>
    </div>
  );
}
