import { useState } from 'react';
import { API_BASE_URL } from '../../api';
import { Attachment } from '../../types/message';
import ImageViewer from './ImageViewer';
import './Attachment.css';

interface ImageAttachmentProps {
  attachment: Attachment;
  sender: string;
  onLoad?: () => void;
}

const ImageAttachment = ({ attachment, sender, onLoad }: ImageAttachmentProps) => {
  const [open, setOpen] = useState(false);
  const src = `${API_BASE_URL}/uploads/files/${attachment.file_id}`;

  return (
    <>
      <img
        className="msg-image"
        src={src}
        alt={attachment.filename}
        loading="lazy"
        onLoad={onLoad}
        onClick={() => setOpen(true)}
      />

      {open && (
        <ImageViewer
          src={src}
          downloadUrl={`${src}?download=1`}
          title={sender}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
};

export default ImageAttachment;
