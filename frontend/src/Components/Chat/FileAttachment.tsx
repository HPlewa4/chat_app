import { File, FileArchive, FileText } from 'lucide-react';
import { API_BASE_URL } from '../../api';
import { Attachment } from '../../types/message';
import './Attachment.css';

export const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const fileIcon = (filename: string) => {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return FileArchive;
  if (['pdf', 'doc', 'docx', 'txt', 'odt', 'rtf', 'md'].includes(ext)) return FileText;
  return File;
};

interface FileAttachmentProps {
  attachment: Attachment;
}

const FileAttachment = ({ attachment }: FileAttachmentProps) => {
  const Icon = fileIcon(attachment.filename);

  return (
    <a className="msg-file" href={`${API_BASE_URL}/uploads/files/${attachment.file_id}`}>
      <span className="msg-file-icon">
        <Icon size={20} />
      </span>
      <span className="msg-file-info">
        <span className="msg-file-name">{attachment.filename}</span>
        <span className="msg-file-size">{formatSize(attachment.size)}</span>
      </span>
    </a>
  );
};

export default FileAttachment;
