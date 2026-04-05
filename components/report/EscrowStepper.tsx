// Server-safe (no hooks) — 에스크로 단계 표시
import type { ReportStatus } from '@/types/database';

type Step = {
  key: 'pending' | ReportStatus;
  label: string;
  desc: string;
};

const STEPS: Step[] = [
  { key: 'pending',  label: '시공 대기',   desc: '업체가 시공 후 사진을 업로드합니다' },
  { key: 'uploaded', label: '검수 대기',   desc: '시공 전·후 사진을 확인하고 승인하세요' },
  { key: 'approved', label: '정산 처리',   desc: '토스페이먼츠 에스크로 정산 중' },
  { key: 'paid',     label: '완료',        desc: '시공 완료 및 정산이 끝났습니다' },
];

const ORDER: Record<Step['key'], number> = {
  pending: 0, uploaded: 1, approved: 2, paid: 3,
};

type Props = {
  status: Step['key'];
};

export default function EscrowStepper({ status }: Props) {
  const current = ORDER[status];

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-4">
        에스크로 진행 단계
      </h3>
      <ol className="flex flex-col gap-3 sm:flex-row sm:gap-0">
        {STEPS.map((step, i) => {
          const done    = i < current;
          const active  = i === current;
          const pending = i > current;

          return (
            <li key={step.key} className="flex sm:flex-col sm:flex-1 items-start sm:items-center gap-3 sm:gap-2">
              {/* 연결선 (데스크탑) */}
              {i > 0 && (
                <div className={`hidden sm:block h-0.5 w-full mt-3 -mx-2 ${done ? 'bg-blue-500' : 'bg-gray-200'}`} />
              )}

              {/* 원형 아이콘 */}
              <div className={`relative z-10 flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold shrink-0 ${
                done   ? 'bg-blue-500 text-white' :
                active ? 'bg-blue-600 text-white ring-4 ring-blue-100' :
                         'bg-gray-100 text-gray-400'
              }`}>
                {done ? '✓' : i + 1}
              </div>

              {/* 텍스트 */}
              <div className="sm:text-center">
                <p className={`text-xs font-semibold ${active ? 'text-blue-600' : done ? 'text-gray-700' : 'text-gray-400'}`}>
                  {step.label}
                </p>
                {active && (
                  <p className="text-xs text-gray-500 mt-0.5 hidden sm:block">{step.desc}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {/* 현재 상태 설명 (모바일) */}
      <p className="sm:hidden mt-3 text-xs text-gray-500 border-t border-gray-100 pt-3">
        {STEPS[current].desc}
      </p>
    </div>
  );
}
