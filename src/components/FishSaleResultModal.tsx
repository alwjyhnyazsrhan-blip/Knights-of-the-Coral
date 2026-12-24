import React from 'react';
import winBgImg from '../assets/images/sale_result_win_clean_1797617451187.webp';
import loseBgImg from '../assets/images/sale_result_lose_clean_1797617451745.webp';

export interface FishSaleReceiptData {
  fishName: string;
  amount: number;
  basePrice: number;
  freshnessPenalty: number;
  freshnessPct: number;
  finalIncome: number;
  stars: number;
  outcome: 'win' | 'lose';
  marketNote?: string;
}

interface FishSaleResultModalProps {
  receiptData: FishSaleReceiptData;
  onReturnToStorage: () => void;
  onReturnToHarbor: () => void;
}

const RefreshIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
    <path d="M16 16h5v5" />
  </svg>
);

const HomeIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 3.2 2.5 11.4a.8.8 0 0 0 .52 1.4H5v7.4c0 .55.45 1 1 1h4v-5.5h4v5.5h4c.55 0 1-.45 1-1v-7.4h1.98a.8.8 0 0 0 .52-1.4L12 3.2Z" />
  </svg>
);

const FishSaleResultModal: React.FC<FishSaleResultModalProps> = ({
  receiptData,
  onReturnToStorage,
  onReturnToHarbor,
}) => {
  const isWin = receiptData.outcome === 'win';
  const bgImage = isWin ? winBgImg : loseBgImg;
  const noteText =
    receiptData.marketNote ||
    (isWin ? 'لقد قمت بصفقة رائعة' : 'لقد بعت بسعر سيء أو سمكك فاسد');

  return (
    <div
      className="fixed inset-0 z-[160] flex items-center justify-center p-2 sm:p-3 overflow-hidden font-['Cairo',_sans-serif]"
      dir="rtl"
      style={{
        background: isWin
          ? 'radial-gradient(circle at 50% 30%, #0369a1 0%, #072f5f 55%, #020f24 100%)'
          : 'radial-gradient(circle at 50% 25%, #0c4a6e 0%, #06213d 55%, #020a18 100%)',
      }}
    >
      {/* Strict 9:16 portrait stage locked to the exact generated artwork */}
      <div
        className="relative select-none rounded-2xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.85)] animate-in zoom-in-95 duration-200"
        style={{
          aspectRatio: '9 / 16',
          height: 'min(96dvh, calc(96vw * 16 / 9))',
          width: 'auto',
          maxWidth: '96vw',
          containerType: 'inline-size',
        }}
      >
        <img
          src={bgImage}
          alt={isWin ? 'نتيجة البيع - حظه ممتاز' : 'نتيجة البيع - خاسر'}
          className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
          draggable={false}
        />

        {isWin ? (
          <>
            {/* Top Wooden Crown Banner: نتيجة البيع */}
            <div
              className="absolute flex items-center justify-center pointer-events-none"
              style={{ top: '5.5%', left: '21%', right: '21%', height: '6.2%' }}
            >
              <span
                className="font-black text-[#fef08a] leading-none whitespace-nowrap"
                style={{
                  fontSize: '7.4cqw',
                  textShadow:
                    '0 0.5cqw 0 #4a2305, 0 0.9cqw 1.6cqw rgba(0,0,0,0.95)',
                }}
              >
                نتيجة البيع
              </span>
            </div>

            {/* Purple Winged Shield Plaque: حظه ممتاز */}
            <div
              className="absolute flex flex-col items-center justify-center pointer-events-none"
              style={{ top: '24.6%', left: '9.5%', width: '37%', height: '10.6%' }}
            >
              <span
                className="font-black leading-[1.02] text-center"
                style={{
                  fontSize: '8.4cqw',
                  color: '#fef08a',
                  WebkitTextStroke: '0.45cqw #7f1d1d',
                  paintOrder: 'stroke fill',
                  textShadow:
                    '0 0.65cqw 0 #7f1d1d, 0 1.2cqw 2cqw rgba(0,0,0,0.85)',
                }}
              >
                حظه
                <br />
                ممتاز
              </span>
            </div>

            {/* Scroll Row 1: إجمالي السعر */}
            <div
              className="absolute flex items-center justify-between gap-[2cqw] pointer-events-none"
              style={{ top: '44.0%', left: '16.5%', right: '16.0%', height: '6.8%' }}
            >
              <span
                className="font-black text-[#1c0f04] leading-none whitespace-nowrap"
                style={{ fontSize: '4.5cqw' }}
              >
                إجمالي السعر:
              </span>
              <span
                className="font-black text-[#1746b5] leading-none whitespace-nowrap tabular-nums"
                style={{ fontSize: '4.8cqw' }}
              >
                {receiptData.basePrice.toLocaleString()} ذهب
              </span>
            </div>

            {/* Scroll Row 2: طازجة بنسبة */}
            <div
              className="absolute flex items-center justify-between gap-[2cqw] pointer-events-none"
              style={{ top: '50.8%', left: '16.5%', right: '16.0%', height: '6.4%' }}
            >
              <span
                className="font-black text-[#1c0f04] leading-none whitespace-nowrap"
                style={{ fontSize: '4.5cqw' }}
              >
                طازجة بنسبة:
              </span>
              <span
                className="font-black text-[#1746b5] leading-none whitespace-nowrap tabular-nums"
                style={{ fontSize: '5.5cqw' }}
              >
                {receiptData.freshnessPct}%
              </span>
            </div>

            {/* Scroll Row 3: الدخل */}
            <div
              className="absolute flex items-center justify-between gap-[2cqw] pointer-events-none"
              style={{ top: '57.2%', left: '16.5%', right: '16.0%', height: '6.4%' }}
            >
              <span
                className="font-black text-[#1c0f04] leading-none whitespace-nowrap"
                style={{ fontSize: '4.7cqw' }}
              >
                الدخل:
              </span>
              <span
                className="font-black text-[#1746b5] leading-none whitespace-nowrap tabular-nums"
                style={{ fontSize: '4.8cqw' }}
              >
                {receiptData.finalIncome.toLocaleString()} ذهب
              </span>
            </div>

            {/* Dark Wood Handshake Banner Note */}
            <div
              className="absolute flex items-center justify-center px-[2cqw] pointer-events-none"
              style={{ top: '64.3%', left: '15.0%', right: '26.0%', height: '4.5%' }}
            >
              <span
                className="font-black text-[#fff7e6] leading-tight text-center truncate"
                style={{
                  fontSize: noteText.length > 26 ? '3.2cqw' : '4.2cqw',
                  textShadow: '0 0.35cqw 0.7cqw rgba(0,0,0,0.95)',
                }}
              >
                {noteText}
              </span>
            </div>

            {/* Gold Button: العودة إلى المخزن */}
            <button
              type="button"
              onClick={onReturnToStorage}
              className="absolute flex items-center justify-center gap-[2.5cqw] rounded-full cursor-pointer transition-transform hover:brightness-105 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-200"
              style={{ top: '71.4%', left: '16.5%', right: '16.5%', height: '7.4%' }}
            >
              <span
                className="font-black text-[#1b1102] leading-none whitespace-nowrap"
                style={{
                  fontSize: '5.1cqw',
                  textShadow: '0 0.2cqw 0 rgba(255,255,255,0.45)',
                }}
              >
                العودة إلى المخزن
              </span>
              <RefreshIcon className="w-[6.2cqw] h-[6.2cqw] text-[#1b1102] shrink-0" />
            </button>

            {/* Blue Button: العودة للمحيط */}
            <button
              type="button"
              onClick={onReturnToHarbor}
              className="absolute flex items-center justify-center gap-[2.5cqw] rounded-full cursor-pointer transition-transform hover:brightness-105 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-200"
              style={{ top: '79.5%', left: '16.5%', right: '16.5%', height: '7.3%' }}
            >
              <span
                className="font-black text-white leading-none whitespace-nowrap"
                style={{
                  fontSize: '5.2cqw',
                  textShadow: '0 0.4cqw 0.8cqw rgba(0,0,0,0.65)',
                }}
              >
                العودة للمحيط
              </span>
              <HomeIcon className="w-[6.4cqw] h-[6.4cqw] text-white shrink-0 drop-shadow-[0_0.3cqw_0.6cqw_rgba(0,0,0,0.65)]" />
            </button>
          </>
        ) : (
          <>
            {/* Top Wooden Crown Banner: نتيجة البيع */}
            <div
              className="absolute flex items-center justify-center pointer-events-none"
              style={{ top: '5.5%', left: '21%', right: '21%', height: '6.4%' }}
            >
              <span
                className="font-black text-[#fef08a] leading-none whitespace-nowrap"
                style={{
                  fontSize: '7.4cqw',
                  textShadow:
                    '0 0.5cqw 0 #4a2305, 0 0.9cqw 1.6cqw rgba(0,0,0,0.95)',
                }}
              >
                نتيجة البيع
              </span>
            </div>

            {/* Pinned Torn Parchment Note: خاسر */}
            <div
              className="absolute flex flex-col items-center justify-center pointer-events-none"
              style={{
                top: '19.5%',
                left: '54%',
                width: '39%',
                height: '13.5%',
                transform: 'rotate(-8deg)',
              }}
            >
              <span
                className="font-black leading-none text-[#9b0f0f] whitespace-nowrap"
                style={{
                  fontSize: '12.5cqw',
                  textShadow:
                    '0 0.45cqw 0 rgba(255,245,220,0.7), 0 0.9cqw 1.4cqw rgba(60,5,5,0.45)',
                }}
              >
                خاسر
              </span>
              <div
                className="mt-[1.4cqw] w-[72%] h-[1.2cqw] rounded-full opacity-90"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(155,15,15,0.2) 0%, #b91c1c 35%, #991b1b 75%, rgba(155,15,15,0.15) 100%)',
                }}
              />
            </div>

            {/* Dark Wood Helm Tab: التقييم */}
            <div
              className="absolute flex items-center justify-center pointer-events-none"
              style={{ top: '40.3%', right: '13.5%', width: '21.5%', height: '4.9%' }}
            >
              <span
                className="font-black text-[#fff7e6] leading-none whitespace-nowrap"
                style={{
                  fontSize: '4.4cqw',
                  textShadow: '0 0.3cqw 0.7cqw rgba(0,0,0,0.9)',
                }}
              >
                التقييم
              </span>
            </div>

            {/* Scroll Row 1: إجمالي السعر */}
            <div
              className="absolute flex items-center justify-between gap-[1.5cqw] pointer-events-none"
              style={{ top: '45.2%', left: '27.5%', right: '14.5%', height: '5.8%' }}
            >
              <span
                className="font-black text-[#1c0f04] leading-none whitespace-nowrap"
                style={{ fontSize: '4.1cqw' }}
              >
                إجمالي السعر:
              </span>
              <span
                className="font-black text-[#1746b5] leading-none whitespace-nowrap tabular-nums"
                style={{
                  fontSize:
                    receiptData.basePrice >= 10000000 ? '3.5cqw' : '4.2cqw',
                }}
              >
                {receiptData.basePrice.toLocaleString()} ذهب
              </span>
            </div>

            {/* Scroll Row 2: طازجة بنسبة */}
            <div
              className="absolute flex items-center justify-between gap-[1.5cqw] pointer-events-none"
              style={{ top: '51.0%', left: '27.5%', right: '14.5%', height: '6.5%' }}
            >
              <span
                className="font-black text-[#1c0f04] leading-none whitespace-nowrap"
                style={{ fontSize: '4.1cqw' }}
              >
                طازجة بنسبة:
              </span>
              <span
                className="font-black text-[#1746b5] leading-none whitespace-nowrap tabular-nums"
                style={{ fontSize: '5.0cqw' }}
              >
                {receiptData.freshnessPct}%
              </span>
            </div>

            {/* Scroll Row 3 Dark Wood Anchor Tab: الدخل */}
            <div
              className="absolute flex items-center justify-center pointer-events-none"
              style={{ top: '58.1%', right: '13.5%', width: '21.5%', height: '5.0%' }}
            >
              <span
                className="font-black text-[#fff7e6] leading-none whitespace-nowrap"
                style={{
                  fontSize: '4.4cqw',
                  textShadow: '0 0.3cqw 0.7cqw rgba(0,0,0,0.9)',
                }}
              >
                الدخل:
              </span>
            </div>

            {/* Scroll Row 3 Value on Parchment */}
            <div
              className="absolute flex items-center justify-end pointer-events-none"
              style={{ top: '57.6%', left: '8.5%', right: '36.5%', height: '6.0%' }}
            >
              <span
                className="font-black text-[#1746b5] leading-none whitespace-nowrap tabular-nums"
                style={{
                  fontSize:
                    receiptData.finalIncome >= 10000000 ? '4.0cqw' : '4.8cqw',
                }}
              >
                {receiptData.finalIncome.toLocaleString()} ذهب
              </span>
            </div>

            {/* Dark Navy-Gold Banner Note */}
            <div
              className="absolute flex items-center justify-center px-[2cqw] pointer-events-none"
              style={{ top: '67.2%', left: '9.0%', right: '9.0%', height: '4.5%' }}
            >
              <span
                className="font-black text-[#f1f5f9] leading-tight text-center truncate"
                style={{
                  fontSize: noteText.length > 34 ? '3.0cqw' : '3.6cqw',
                  textShadow: '0 0.35cqw 0.7cqw rgba(0,0,0,0.95)',
                }}
              >
                {noteText}
              </span>
            </div>

            {/* Gold Button: العودة إلى المخزن */}
            <button
              type="button"
              onClick={onReturnToStorage}
              className="absolute flex items-center justify-center gap-[2.5cqw] rounded-full cursor-pointer transition-transform hover:brightness-105 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-200"
              style={{ top: '73.1%', left: '19.0%', right: '19.0%', height: '7.0%' }}
            >
              <span
                className="font-black text-[#1b1102] leading-none whitespace-nowrap"
                style={{
                  fontSize: '4.8cqw',
                  textShadow: '0 0.2cqw 0 rgba(255,255,255,0.45)',
                }}
              >
                العودة إلى المخزن
              </span>
              <RefreshIcon className="w-[5.8cqw] h-[5.8cqw] text-[#1b1102] shrink-0" />
            </button>

            {/* Blue Button: العودة للمحيط */}
            <button
              type="button"
              onClick={onReturnToHarbor}
              className="absolute flex items-center justify-center gap-[2.5cqw] rounded-full cursor-pointer transition-transform hover:brightness-105 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-200"
              style={{ top: '81.3%', left: '19.0%', right: '19.0%', height: '7.0%' }}
            >
              <span
                className="font-black text-white leading-none whitespace-nowrap"
                style={{
                  fontSize: '4.9cqw',
                  textShadow: '0 0.4cqw 0.8cqw rgba(0,0,0,0.65)',
                }}
              >
                العودة للمحيط
              </span>
              <HomeIcon className="w-[6.0cqw] h-[6.0cqw] text-white shrink-0 drop-shadow-[0_0.3cqw_0.6cqw_rgba(0,0,0,0.65)]" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default FishSaleResultModal;
