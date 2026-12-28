export interface ChatSession {
  id: string;
  username: string;
  last_message: string;
  updated_at: string;
  profile_pic?: string;
  is_group: boolean;
  participants: string[];
  participant_pics: Record<string, string | undefined>;
  admin?: string;
  is_bot_chat?: boolean;
}

export interface ActiveChat {
  id: string;
  title: string;
  isGroup: boolean;
  participants: string[];
  profilePic?: string;
  participantPics: Record<string, string | undefined>;
  admin?: string;
  isBotChat?: boolean;
}

export const toActiveChat = (session: ChatSession): ActiveChat => ({
  id: session.id,
  title: session.username,
  isGroup: session.is_group,
  participants: session.participants,
  profilePic: session.profile_pic,
  participantPics: session.participant_pics,
  admin: session.admin,
  isBotChat: session.is_bot_chat ?? false,
});

export const applyGroupResponse = (chat: ActiveChat, data: any): ActiveChat => ({
  ...chat,
  title: data.name ?? chat.title,
  participants: data.participants,
  participantPics: data.participant_pics || {},
  profilePic: data.profile_pic ?? undefined,
  admin: data.admin ?? undefined,
});
