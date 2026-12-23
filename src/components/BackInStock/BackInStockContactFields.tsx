import { useTranslation } from 'react-i18next';
import type { ChangeEvent } from 'react';
import type {
  BackInStockDraft,
  BackInStockFieldErrors,
} from '@/contexts/BackInStockOfferContext';

// The field styles are shared with the legacy in-chat form.
import '../../views/BackInStockNotify.scss';

const NAME_ERROR_ID = 'weni-back-in-stock-panel-name-error';
const PHONE_ERROR_ID = 'weni-back-in-stock-panel-phone-error';

export interface BackInStockContactFieldsProps {
  draft: BackInStockDraft;
  fieldErrors: BackInStockFieldErrors;
  isDisabled: boolean;
  onNameChange: (value: string) => void;
  onDdiChange: (value: string) => void;
  onNationalChange: (value: string) => void;
}

function inputClassName(isInvalid: boolean): string {
  return isInvalid
    ? 'weni-view-back-in-stock__input weni-view-back-in-stock__input--invalid'
    : 'weni-view-back-in-stock__input';
}

export function BackInStockContactFields({
  draft,
  fieldErrors,
  isDisabled,
  onNameChange,
  onDdiChange,
  onNationalChange,
}: BackInStockContactFieldsProps) {
  const { t } = useTranslation();

  return (
    <section className="weni-view-back-in-stock__fields">
      <div className="weni-view-back-in-stock__field-group">
        <label className="weni-view-back-in-stock__field">
          <input
            className={inputClassName(fieldErrors.name)}
            type="text"
            name="name"
            autoComplete="name"
            placeholder=" "
            aria-required="true"
            aria-invalid={fieldErrors.name}
            aria-describedby={fieldErrors.name ? NAME_ERROR_ID : undefined}
            disabled={isDisabled}
            value={draft.name}
            onChange={(event: ChangeEvent<HTMLInputElement>) =>
              onNameChange(event.target.value)
            }
          />
          <span className="weni-view-back-in-stock__label">
            {t('back_in_stock.name_label')}
          </span>
        </label>

        {fieldErrors.name && (
          <p
            id={NAME_ERROR_ID}
            className="weni-view-back-in-stock__error"
            role="alert"
          >
            {t('back_in_stock.name_required')}
          </p>
        )}
      </div>

      <div className="weni-view-back-in-stock__field-group">
        <div className="weni-view-back-in-stock__phone-row">
          <label className="weni-view-back-in-stock__field weni-view-back-in-stock__field--ddi">
            <input
              className={inputClassName(fieldErrors.phone)}
              type="tel"
              name="ddi"
              inputMode="tel"
              autoComplete="tel-country-code"
              placeholder=" "
              aria-invalid={fieldErrors.phone}
              disabled={isDisabled}
              value={draft.ddi}
              onChange={(event: ChangeEvent<HTMLInputElement>) =>
                onDdiChange(event.target.value)
              }
            />
            <span className="weni-view-back-in-stock__label">
              {t('back_in_stock.ddi_label')}
            </span>
          </label>

          <label className="weni-view-back-in-stock__field weni-view-back-in-stock__field--phone">
            <input
              className={inputClassName(fieldErrors.phone)}
              type="tel"
              name="whatsapp"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder=" "
              aria-invalid={fieldErrors.phone}
              aria-describedby={fieldErrors.phone ? PHONE_ERROR_ID : undefined}
              disabled={isDisabled}
              value={draft.nationalNumber}
              onChange={(event: ChangeEvent<HTMLInputElement>) =>
                onNationalChange(event.target.value)
              }
            />
            <span className="weni-view-back-in-stock__label">
              {t('back_in_stock.whatsapp_label')}
            </span>
          </label>
        </div>

        {fieldErrors.phone && (
          <p
            id={PHONE_ERROR_ID}
            className="weni-view-back-in-stock__error"
            role="alert"
          >
            {t('back_in_stock.invalid_phone')}
          </p>
        )}
      </div>
    </section>
  );
}

export default BackInStockContactFields;
