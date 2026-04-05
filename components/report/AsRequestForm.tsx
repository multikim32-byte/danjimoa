'use client';

import { useState, useRef, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/client';
import { submitAsRequest } from '@/app/actions/report';

const schema = z.object({
  description: z.string().min(10, '하자 내용을 10자 이상 입력해주세요'),
});
type FormValues = z.infer<typeof schema>;

type Props = { orderId: string };

export default function AsRequestForm({ orderId }: Props) {
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  function handlePhoto(files: FileList | null) {
    if (!files?.[0]) return;
    setPhotoFile(files[0]);
    setPhotoPreview(URL.createObjectURL(files[0]));
  }

  function onSubmit(values: FormValues) {
    setServerError(null);
    startTransition(async () => {
      let photoPath: string | undefined;

      // 사진이 있으면 Storage 업로드
      if (photoFile) {
        const supabase = createClient();
        const ext = photoFile.name.split('.').pop() ?? 'jpg';
        const { data, error } = await supabase.storage
          .from('as-photos')
          .upload(`${orderId}/${Date.now()}.${ext}`, photoFile, { upsert: false });

        if (error) {
          setServerError('사진 업로드에 실패했습니다.');
          return;
        }
        photoPath = data.path;
      }

      const result = await submitAsRequest({
        orderId,
        description: values.description,
        photoPath,
      });

      if (!result.ok) {
        setServerError(result.error);
      } else {
        setSubmitted(true);
        reset();
        setPhotoFile(null);
        setPhotoPreview(null);
      }
    });
  }

  return (
    <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
      {/* A/S 정책 안내 */}
      <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 space-y-1">
        <p className="text-sm font-semibold text-blue-800">🛡️ A/S 보증 정책 (24개월)</p>
        <ul className="text-xs text-blue-700 space-y-0.5 list-disc list-inside">
          <li>시공 완료일로부터 <strong>24개월</strong> 이내 하자 무상 보수</li>
          <li>구조적 결함 및 재료 불량으로 인한 하자 포함</li>
          <li>입주민 과실로 인한 손상은 유상 처리</li>
          <li>방문판매법 제8조: 계약일로부터 <strong>14일 이내 청약철회</strong> 가능</li>
        </ul>
      </div>

      <h3 className="font-semibold text-gray-800">하자 접수</h3>

      {submitted ? (
        <div className="rounded-xl bg-green-50 border border-green-200 p-4 text-center">
          <p className="font-semibold text-green-700">접수 완료!</p>
          <p className="text-sm text-green-600 mt-1">영업일 기준 2일 내 담당자가 연락드립니다.</p>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="mt-3 text-xs text-green-600 underline"
          >
            추가 접수하기
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {/* 하자 설명 */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              하자 내용 <span className="text-red-400">*</span>
            </label>
            <textarea
              {...register('description')}
              rows={4}
              placeholder="어느 부위에서 어떤 문제가 발생했는지 상세히 적어주세요."
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-500">{errors.description.message}</p>
            )}
          </div>

          {/* 사진 첨부 (선택) */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              하자 사진 첨부 <span className="text-gray-400">(선택)</span>
            </label>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={`w-full rounded-xl border-2 border-dashed px-4 py-4 text-sm transition-colors ${
                photoPreview
                  ? 'border-blue-300 bg-blue-50'
                  : 'border-gray-300 hover:border-blue-300 text-gray-400'
              }`}
            >
              {photoPreview ? (
                <img src={photoPreview} alt="하자 사진" className="mx-auto max-h-40 object-contain rounded-lg" />
              ) : (
                '📎 사진 선택 (JPG / PNG)'
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handlePhoto(e.target.files)}
            />
          </div>

          {serverError && (
            <p className="rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-sm text-red-600">
              {serverError}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-xl bg-gray-800 py-3 text-sm font-semibold text-white hover:bg-gray-900 disabled:opacity-50 transition-colors"
          >
            {isPending ? '접수 중...' : '하자 접수하기'}
          </button>
        </form>
      )}
    </section>
  );
}
