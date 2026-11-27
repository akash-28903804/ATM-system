import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, CreditCard, ImageUp, ShieldCheck, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { isValidAtmPin, isValidCardNumber, isValidIndianMobileNumber } from '../../../shared/cardValidation.mjs';
import api, { getErrorMessage } from '../services/api.js';
import { scanDemoCardImage } from '../services/cardOcr.js';

const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const INITIAL_FORM = {
  cardNumber: '',
  cardholderName: '',
  mobileNumber: '',
  expiryDate: '',
  pin: ''
};

export default function AddCardPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [scanImage, setScanImage] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [scanError, setScanError] = useState('');
  const [scanStatus, setScanStatus] = useState('');
  const [scanProgress, setScanProgress] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [demoOnlyConfirmed, setDemoOnlyConfirmed] = useState(false);
  const [scanConfirmationRequired, setScanConfirmationRequired] = useState(false);
  const [detailsConfirmed, setDetailsConfirmed] = useState(false);
  const cameraInput = useRef(null);
  const galleryInput = useRef(null);
  const navigate = useNavigate();

  useEffect(() => () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
  }, [imagePreviewUrl]);

  async function selectImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setScanError('');
    setScanStatus('');
    setDemoOnlyConfirmed(false);
    setDetailsConfirmed(false);
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
      setScanError('Choose a JPG, JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setScanError('Choose an image that is 5 MB or smaller.');
      return;
    }

    const sourceUrl = URL.createObjectURL(file);
    try {
      const sourceImage = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Invalid image file.'));
        image.src = sourceUrl;
      });
      const scale = Math.min(1, 1800 / sourceImage.naturalWidth, 1400 / sourceImage.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(sourceImage.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(sourceImage.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing is unavailable.');
      context.drawImage(sourceImage, 0, 0, canvas.width, canvas.height);
      const safeImage = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
      if (!safeImage) throw new Error('Image processing failed.');
      if (safeImage.size > MAX_IMAGE_SIZE) {
        setScanError('The processed image is too large. Choose a smaller image.');
        return;
      }
      setScanImage(safeImage);
      setImagePreviewUrl(URL.createObjectURL(safeImage));
      setScanProgress(0);
    } catch {
      setScanError('This image could not be opened or safely processed. Try another image.');
    } finally {
      URL.revokeObjectURL(sourceUrl);
    }
  }

  function removeImage() {
    setScanImage(null);
    setImagePreviewUrl('');
    setScanError('');
    setScanStatus('');
    setScanProgress(0);
    setDemoOnlyConfirmed(false);
    setDetailsConfirmed(false);
  }

  async function scanCard() {
    if (!scanImage) {
      setScanError('Take a photo or choose an image first.');
      return;
    }
    if (!demoOnlyConfirmed) {
      setScanError('Confirm that this is a fictional demo card with no security code or PIN visible.');
      return;
    }

    setScanning(true);
    setScanError('');
    setScanStatus('Starting on-device OCR…');
    setScanProgress(0);
    try {
      const details = await scanDemoCardImage(scanImage, (progress) => {
        setScanStatus(progress.status || 'Reading supported demo-card fields…');
        setScanProgress(Math.round(progress.progress * 100));
      });
      if (!details) {
        setScanError('Could not recognize the configured demo card number. Check the card number, name, and expiry date manually.');
        setScanStatus('');
        return;
      }
      setForm((current) => ({
        ...current,
        cardholderName: details.cardholderName || current.cardholderName,
        cardNumber: details.cardNumber,
        expiryDate: details.expiryDate || current.expiryDate
      }));
      setScanConfirmationRequired(true);
      setDetailsConfirmed(false);
      setScanProgress(100);
      const missingFields = [];
      if (!details.cardholderName) missingFields.push('cardholder name');
      if (!details.expiryDate) missingFields.push('expiry date');
      if (missingFields.length) {
        setScanError(`Could not verify the ${missingFields.join(' and ')}. Correct these fields manually before confirming.`);
        setScanStatus('Demo card number recognized. Review the fields below.');
      } else {
        setScanStatus('Demo card recognized. Review and edit the name, number, and expiry fields below.');
      }
    } catch {
      setScanError('The image could not be scanned. Try a clearer front-side image or enter the details manually.');
      setScanStatus('');
    } finally {
      setScanning(false);
    }
  }

  function update(field, value) {
    const maximum = field === 'cardNumber' ? 16 : field === 'mobileNumber' ? 10 : field === 'pin' ? 4 : undefined;
    setForm((current) => ({
      ...current,
      [field]: maximum ? value.replace(/\D/g, '').slice(0, maximum) : value
    }));
    setDetailsConfirmed(false);
    setError('');
  }

  function confirmDetails() {
    if (!/^[\p{L}\p{M} .'-]{1,80}$/u.test(form.cardholderName.trim())) {
      setError('Review and correct the cardholder name before confirming.');
      return;
    }
    if (!isValidCardNumber(form.cardNumber)) {
      setError('Review and correct the 16-digit demo card number before confirming.');
      return;
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(form.expiryDate)) {
      setError('Review and correct the expiry date in MM/YY format before confirming.');
      return;
    }
    const [month, year] = form.expiryDate.split('/').map(Number);
    if (new Date(Date.UTC(2000 + year, month, 0, 23, 59, 59, 999)) <= new Date()) {
      setError('The card expiry date must be in the future.');
      return;
    }
    setError('');
    setDetailsConfirmed(true);
  }

  async function submit(event) {
    event.preventDefault();
    if (scanConfirmationRequired && !detailsConfirmed) {
      setError('Review the scanned details and confirm them before registering the card.');
      return;
    }
    if (!isValidCardNumber(form.cardNumber)) {
      setError('Enter a valid 16-digit ATM card number.');
      return;
    }
    if (!/^[\p{L}\p{M} .'-]{1,80}$/u.test(form.cardholderName.trim())) {
      setError('Enter the cardholder name printed on your card.');
      return;
    }
    if (!isValidIndianMobileNumber(form.mobileNumber)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(form.expiryDate)) {
      setError('Enter the expiry date in MM/YY format.');
      return;
    }
    const [month, year] = form.expiryDate.split('/').map(Number);
    if (new Date(Date.UTC(2000 + year, month, 0, 23, 59, 59, 999)) <= new Date()) {
      setError('The card expiry date must be in the future.');
      return;
    }
    if (!isValidAtmPin(form.pin)) {
      setError('ATM PIN must contain exactly 4 digits.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.post('/cards/add', form);
      setForm(INITIAL_FORM);
      setScanConfirmationRequired(false);
      removeImage();
      navigate('/cards', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card-page">
      <Link to="/" className="back-link"><ArrowLeft size={16} /> Back to overview</Link>
      <section className="card-form-card">
        <div className="transaction-icon"><CreditCard size={22} /></div>
        <div className="eyebrow">ATM CARD MANAGEMENT</div>
        <h1>Add your ATM card.</h1>
        <p className="transaction-intro">Card details are linked only to your signed-in account. Your PIN is securely hashed.</p>
        <section className="card-scanner" aria-labelledby="card-scanner-heading">
          <div className="card-scanner-heading">
            <div className="eyebrow">ON-DEVICE DEMO SCANNER</div>
            <span className="image-private-label"><ShieldCheck size={14} /> IMAGE NOT UPLOADED</span>
            <h2 id="card-scanner-heading">Scan ATM card</h2>
          </div>
          <p>Use only the fictional demo card, front side only. OCR runs in this browser; only the supported name, demo card number, and expiry are used. Other recognized text is discarded locally, and neither the image nor OCR text is sent to the server.</p>
          <div className="card-scan-actions">
            <button type="button" className="button button-secondary" disabled={scanning} onClick={() => cameraInput.current?.click()}>
              <Camera size={16} /> Take Photo
            </button>
            <button type="button" className="button button-secondary" disabled={scanning} onClick={() => galleryInput.current?.click()}>
              <ImageUp size={16} /> Choose from Gallery
            </button>
          </div>
          <input ref={cameraInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={selectImage} />
          <input ref={galleryInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectImage} />
          <label className="card-scan-attestation">
            <input
              type="checkbox"
              checked={demoOnlyConfirmed}
              onChange={(event) => setDemoOnlyConfirmed(event.target.checked)}
            />
            <span>This is the fictional demo card. No real card, PIN, or security code is visible.</span>
          </label>
          {imagePreviewUrl && (
            <div className="card-scan-preview">
              <img src={imagePreviewUrl} alt="Local preview of the selected fictional demo ATM card" />
              <div className="card-scan-preview-actions">
                <button type="button" className="text-button" disabled={scanning} onClick={() => cameraInput.current?.click()}><Camera size={14} /> Retake Image</button>
                <button type="button" className="text-button" disabled={scanning} onClick={() => galleryInput.current?.click()}><ImageUp size={14} /> Replace Image</button>
                <button type="button" className="text-button image-remove-button" disabled={scanning} onClick={removeImage}><Trash2 size={14} /> Remove Image</button>
              </div>
            </div>
          )}
          {scanError && <div className="error-banner" role="alert">{scanError}</div>}
          {scanStatus && <div className="scan-status" role="status">{scanStatus}</div>}
          {scanning && (
            <div className="scan-progress" role="status">
              <span>Scanning locally… {scanProgress}%</span>
              <progress max="100" value={scanProgress} />
            </div>
          )}
          <button type="button" className="button button-secondary card-scan-submit" disabled={!scanImage || !demoOnlyConfirmed || scanning} onClick={scanCard}>
            {scanning ? <><span className="spinner spinner-dark" /> Scanning ATM card…</> : <><CreditCard size={15} /> Scan ATM Card</>}
          </button>
          {scanConfirmationRequired && (
            <div className="card-scan-confirmation">
              <span>Review and edit the extracted fields below. Mobile number and PIN remain manual.</span>
              <button type="button" className="button button-secondary" disabled={detailsConfirmed} onClick={confirmDetails}>
                {detailsConfirmed ? 'Details Confirmed' : 'Confirm Details'}
              </button>
            </div>
          )}
        </section>
        <form onSubmit={submit} noValidate autoComplete="off">
          <label className="field-label" htmlFor="atm-holder-field">Cardholder name</label>
          <div className="input-wrap"><input id="atm-holder-field" name="atmHolderText" type="text" autoComplete="off" maxLength={80} value={form.cardholderName} onChange={(event) => update('cardholderName', event.target.value)} required placeholder="Name printed on your card" /></div>

          <label className="field-label card-form-label" htmlFor="atm-identifier-field">ATM card number</label>
          <div className="input-wrap"><input id="atm-identifier-field" name="atmIdentifierDigits" type="text" inputMode="numeric" autoComplete="off" minLength={16} maxLength={16} pattern="[0-9]{16}" value={form.cardNumber} onChange={(event) => update('cardNumber', event.target.value)} required placeholder="Enter 16 digits" /></div>

          <label className="field-label card-form-label" htmlFor="atm-contact-field">Registered mobile number</label>
          <div className="input-wrap"><input id="atm-contact-field" name="atmRegisteredContactDigits" type="tel" inputMode="numeric" autoComplete="off" minLength={10} maxLength={10} pattern="[0-9]{10}" value={form.mobileNumber} onChange={(event) => update('mobileNumber', event.target.value)} required placeholder="10-digit Indian mobile number" /></div>

          <div className="card-form-row">
            <div>
              <label className="field-label" htmlFor="atm-validity-field">Expiry date</label>
              <div className="input-wrap"><input id="atm-validity-field" name="atmValidityText" type="text" inputMode="numeric" autoComplete="off" maxLength={5} value={form.expiryDate} onChange={(event) => update('expiryDate', event.target.value.replace(/[^\d/]/g, '').slice(0, 5))} required placeholder="MM/YY" /></div>
            </div>
            <div>
              <label className="field-label" htmlFor="atm-access-code-field">4-digit ATM PIN</label>
              <div className="input-wrap"><input id="atm-access-code-field" name="atmSecretDigits" inputMode="numeric" autoComplete="off" type="password" minLength={4} maxLength={4} pattern="[0-9]{4}" value={form.pin} onChange={(event) => update('pin', event.target.value)} required placeholder="Enter your 4-digit PIN" /></div>
            </div>
          </div>
          {error && <div className="error-banner" role="alert">{error}</div>}
          <button type="submit" className="button button-primary login-submit" disabled={loading || scanning || (scanConfirmationRequired && !detailsConfirmed)}>
            {loading ? <><span className="spinner" /> Saving card…</> : scanConfirmationRequired && !detailsConfirmed ? <>Confirm scanned details first <ArrowRight size={18} /></> : <>Register ATM card <ArrowRight size={18} /></>}
          </button>
        </form>
        <div className="login-security"><ShieldCheck size={15} /> Full card number and PIN are never returned by the API</div>
      </section>
    </div>
  );
}
