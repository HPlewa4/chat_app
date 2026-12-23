import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from "react-i18next";
import { Download, X } from 'lucide-react';
import './Attachment.css';

interface ImageViewerProps {
  src: string;
  downloadUrl: string;
  title: string;
  onClose: () => void;
}

const ImageViewer = ({ src, downloadUrl, title, onClose }: ImageViewerProps) => {
  const { t } = useTranslation();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;

    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div className="image-viewer" onClick={onClose}>
      <div className="image-viewer-bar" onClick={(e) => e.stopPropagation()}>
        <span className="image-viewer-title">{title}</span>
        <a className="image-viewer-btn" href={downloadUrl} title={t("attachment.download")}>
          <Download size={20} />
        </a>
        <button className="image-viewer-btn" onClick={onClose} title={t("attachment.close")}>
          <X size={22} />
        </button>
      </div>

      <img src={src} alt={title} onClick={(e) => e.stopPropagation()} />
    </div>,
    document.body
  );
};

export default ImageViewer;
