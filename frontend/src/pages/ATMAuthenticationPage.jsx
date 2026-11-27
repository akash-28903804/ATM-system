import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Camera, CreditCard, Delete, ImageUp, LockKeyhole, ShieldCheck, Trash2, Upload } from 'lucide-react';
import api, { getErrorMessage } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { isValidAtmPin, isValidCardNumber } from '../../../shared/cardValidation.mjs';

const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export default function ATMAuthenticationPage() {
  const [cardNumber, setCardNumber] = useState('');
  const [pin, setPin] = useState('');
  const [activeField, setActiveField] = useState('card');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imageBlob, setImageBlob] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [imageError, setImageError] = useState('');
  const [imageMessage, setImageMessage] = useState('');
  const [imageProgress, setImageProgress] = useState(0);
  const [imageUploading, setImageUploading] = useState(false);
  const [sensitiveAreasCovered, setSensitiveAreasCovered] = useState(false);
  const cameraInput = useRef(null);
  const galleryInput = useRef(null);
  const { refreshAuth } = useAuth();
  const navigate = useNavigate();

  useEffect(() => () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
  }, [imagePreviewUrl]);

  async function selectImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setSensitiveAreasCovered(false);
    setImageError('');
    setImageMessage('');
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
      setImageError('Choose a JPG, JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setImageError('Choose an image that is 5 MB or smaller.');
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
      const scale = Math.min(1, 1600 / sourceImage.naturalWidth, 1200 / sourceImage.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(sourceImage.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(sourceImage.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing is unavailable.');
      context.drawImage(sourceImage, 0, 0, canvas.width, canvas.height);
      const safePreview = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
      if (!safePreview) throw new Error('Image processing failed.');

      setImageBlob(safePreview);
      setImagePreviewUrl(URL.createObjectURL(safePreview));
      setImageProgress(0);
    } catch {
      setImageError('This image could not be opened or safely processed. Try another image.');
    } finally {
      URL.revokeObjectURL(sourceUrl);
    }
  }

  function removeImage() {
    setImageBlob(null);
    setImagePreviewUrl('');
    setImageError('');
    setImageMessage('');
    setImageProgress(0);
    setSensitiveAreasCovered(false);
  }

  async function submitImage() {
    if (!imageBlob) {
      setImageError('Take a photo or choose an image first.');
      return;
    }
    if (!sensitiveAreasCovered) {
      setImageError('Cover card numbers, expiry, and CVV/security codes before taking or choosing a photo.');
      return;
    }
    setImageError('');
    setImageMessage('');
    setImageProgress(0);
    setImageUploading(true);
    try {
      const { data } = await api.post('/cards/verify-image', imageBlob, {
        headers: { 'Content-Type': imageBlob.type },
        onUploadProgress(progressEvent) {
          if (progressEvent.total) {
            setImageProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
          }
        }
      });
      setImageProgress(100);
      setImageMessage(data.message);
    } catch (requestError) {
      setImageError(getErrorMessage(requestError));
    } finally {
      setImageUploading(false);
    }
  }

  function pressKey(key) {
    setError('');
    if (activeField === 'card') {
      setCardNumber((value) => key === 'delete' ? value.slice(0, -1) : value.length < 16 ? value + key : value);
    } else {
      setPin((value) => key === 'delete' ? value.slice(0, -1) : value.length < 4 ? value + key : value);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (!isValidCardNumber(cardNumber)) {
      setError('Enter a valid 16-digit ATM card number.');
      return;
    }
    if (!isValidAtmPin(pin)) {
      setError('ATM PIN must contain exactly 4 digits.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await api.post('/atm/verify-card', { cardNumber, pin });
      setPin('');
      await refreshAuth();
      navigate('/atm', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setPin('');
      setActiveField('pin');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="atm-auth-page">
      <Link to="/" className="back-link"><ArrowLeft size={16} /> Back to overview</Link>
      <section className="atm-auth-card">
        <div className="transaction-icon"><CreditCard size={22} /></div>
        <div className="eyebrow">ATM CARD AUTHENTICATION</div>
        <h1>Start your ATM session.</h1>
        <p className="transaction-intro">Your mobile number is verified. Authenticate your card to securely access your bank account.</p>
        <section className="card-image-capture" aria-labelledby="card-image-heading">
          <div className="card-image-heading">
            <div>
              <div className="eyebrow">OPTIONAL · CARD IMAGE CHECK</div>
              <h2 id="card-image-heading">Add a card photo</h2>
            </div>
            <span className="image-private-label"><ShieldCheck size={14} /> NOT STORED</span>
          </div>
          <p>Cover the full card number, expiry date, and CVV/security code with an opaque cover before taking or choosing a photo. Never include your PIN.</p>
          <label className="image-safety-check">
            <input
              type="checkbox"
              checked={sensitiveAreasCovered}
              onChange={(event) => setSensitiveAreasCovered(event.target.checked)}
            />
            <span>I have covered all sensitive card details before taking or choosing this image.</span>
          </label>
          <div className="image-picker-actions">
            <button type="button" className="button button-secondary" disabled={!sensitiveAreasCovered || imageUploading} onClick={() => cameraInput.current?.click()}>
              <Camera size={16} /> Take Photo
            </button>
            <button type="button" className="button button-secondary" disabled={!sensitiveAreasCovered || imageUploading} onClick={() => galleryInput.current?.click()}>
              <ImageUp size={16} /> Choose from Gallery
            </button>
          </div>
          <input ref={cameraInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={selectImage} />
          <input ref={galleryInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectImage} />
          {imagePreviewUrl && (
            <div className="card-image-preview">
              <img src={imagePreviewUrl} alt="Processed preview of the selected card image" />
              <div className="image-preview-actions">
                <button type="button" className="text-button" disabled={imageUploading} onClick={() => cameraInput.current?.click()}><Camera size={14} /> Retake / replace</button>
                <button type="button" className="text-button image-remove-button" disabled={imageUploading} onClick={removeImage}><Trash2 size={14} /> Remove</button>
              </div>
            </div>
          )}
          {imageError && <div className="error-banner" role="alert">{imageError}</div>}
          {imageMessage && <div className="success-banner" role="status">{imageMessage}</div>}
          {imageUploading && (
            <div className="image-progress" role="status">
              <span>Uploading temporarily… {imageProgress}%</span>
              <progress max="100" value={imageProgress} />
            </div>
          )}
          <button type="button" className="button button-secondary image-submit-button" disabled={!imageBlob || imageUploading || !sensitiveAreasCovered} onClick={submitImage}>
            {imageUploading ? <><span className="spinner spinner-dark" /> Processing image…</> : <><Upload size={15} /> Submit image for check</>}
          </button>
          <div className="image-retention-note">The browser strips image metadata. The authenticated API checks the format and discards the image in memory; it is not proof of ownership. Continue below with your card number and PIN.</div>
        </section>
        <form onSubmit={submit} noValidate>
          <label htmlFor="atm-card-number" className="field-label">16-digit ATM card number</label>
          <div className={`input-wrap ${activeField === 'card' ? 'input-focused' : ''}`}>
            <input
              id="atm-card-number"
              value={cardNumber}
              onChange={(event) => setCardNumber(event.target.value.replace(/\D/g, '').slice(0, 16))}
              onFocus={() => setActiveField('card')}
              inputMode="numeric"
              autoComplete="off"
              maxLength={16}
              placeholder="Enter your 16-digit card number"
              required
            />
          </div>
          <div className="atm-pin-heading">
            <label htmlFor="atm-pin" className="field-label">4-digit ATM PIN</label>
            <span className="pin-lock"><LockKeyhole size={13} /> ENCRYPTED</span>
          </div>
          <div className={`input-wrap pin-input ${activeField === 'pin' ? 'input-focused' : ''}`}>
            <input
              id="atm-pin"
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))}
              onFocus={() => setActiveField('pin')}
              inputMode="numeric"
              autoComplete="off"
              type="password"
              minLength={4}
              maxLength={4}
              pattern="[0-9]{4}"
              placeholder="Enter your 4-digit PIN"
              required
            />
            <div className="pin-dots" aria-hidden="true">{Array.from({ length: 4 }, (_, index) => <span key={index} className={index < pin.length ? 'filled' : ''} />)}</div>
          </div>
          <div className="keypad" aria-label="ATM numeric keypad">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'delete', '0', 'clear'].map((key) => (
              <button
                key={key}
                type="button"
                className={`key ${key === 'clear' ? 'key-clear' : ''}`}
                onClick={() => {
                  if (key === 'clear') activeField === 'card' ? setCardNumber('') : setPin('');
                  else pressKey(key);
                }}
                aria-label={key === 'delete' ? 'Delete last digit' : key === 'clear' ? 'Clear current field' : `Enter ${key}`}
              >
                {key === 'delete' ? <Delete size={18} /> : key === 'clear' ? 'CLEAR' : key}
              </button>
            ))}
          </div>
          {error && <div className="error-banner" role="alert">{error}</div>}
          <button type="submit" className="button button-primary login-submit" disabled={loading}>
            {loading ? <><span className="spinner" /> Verifying card…</> : <>Authenticate card <ArrowRight size={18} /></>}
          </button>
        </form>
        <div className="login-security"><ShieldCheck size={15} /> PIN is verified securely and never stored in plain text</div>
      </section>
    </div>
  );
}
