import { useTranslation } from 'react-i18next';
import type { BackInStockPreview } from '@/utils/backInStockPreview';

import './BackInStockProductPreview.scss';

export type BackInStockProductPreviewProps = BackInStockPreview;

export function BackInStockProductPreview({
  productName,
  variationLabel,
  imageUrl,
}: BackInStockProductPreviewProps) {
  const { t } = useTranslation();
  const previewClassName = imageUrl
    ? 'weni-back-in-stock-preview'
    : 'weni-back-in-stock-preview weni-back-in-stock-preview--no-image';

  return (
    <section className={previewClassName}>
      {imageUrl ? (
        <img
          className="weni-back-in-stock-preview__thumbnail"
          src={imageUrl}
          alt=""
          loading="lazy"
        />
      ) : (
        <span
          className="weni-back-in-stock-preview__thumbnail"
          aria-hidden="true"
        />
      )}

      <div className="weni-back-in-stock-preview__info">
        <p className="weni-back-in-stock-preview__name">{productName}</p>
        <p className="weni-back-in-stock-preview__variation-row">
          {variationLabel && (
            <span className="weni-back-in-stock-preview__variation">
              {variationLabel}
            </span>
          )}
          <span className="weni-back-in-stock-preview__tag">
            {t('back_in_stock.sold_out')}
          </span>
        </p>
      </div>
    </section>
  );
}

export default BackInStockProductPreview;
