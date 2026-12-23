export interface Attachment {
  file_id: string;
  filename: string;
  content_type: string;
  size: number;
  is_image: boolean;
}

export interface MessageType {
  id?: string;
  user: string;
  text: string;
  attachment?: Attachment | null;
}
