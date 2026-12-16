import type { BoardPermissions } from "./permissions";

export type User = {
  id: string;
  name: string;
  username: string;
  email?: string;
  avatar?: string | null;
};

export type BoardRole = "owner" | "admin" | "member" | "guest";
export type AssignableRole = Exclude<BoardRole, "owner">;

export type BoardMember = User & {
  role: BoardRole;
};

export type Attachment = {
  id: string;
  originalName: string;
  mimeType?: string;
  size: number;
  uploadedBy?: string;
  createdAt?: string;
};

export type ChecklistItem = {
    id: string;
    text: string;
    done: boolean;
    assignees: string[];
    dueDate: string | null;
};

export type Checklist = {
    id: string;
    title: string;
    items: ChecklistItem[];
};

export type Note = {
  id: string;
  title?: string;
  content?: string;
  columnId: string;
  labelIds: string[];
  assigneeIds: string[];
  dueDate?: string | null;
  completed?: boolean;
  position: number;
  attachments?: Attachment[];
  checklists?: Checklist[];
  commentsCount?: number;
};

export type Column = {
  id: string;
  title: string;
  color: string;
  position: number;
};

export type Label = {
  id: string;
  title: string;
  color: string;
};

export type BoardBackground = {
  type: "color" | "image";
  value: string;
};

export type Board = {
  id: string;
  title: string;
  columns: Column[];
  notes: Note[];
  labels: Label[];
  members: BoardMember[];
  role: BoardRole;
  permissions: BoardPermissions;
  background: BoardBackground;
};

//activity
export type ActivityAuthor = { id: string; name: string; avatar?: string };

type Base = {
  id: string;
  noteId: string;
  createdAt: string;
  author: ActivityAuthor | null;
};

export type Reaction = {
  emoji: string;
  userIds: string[];
};

export type CommentItem = Base & {
  type: "comment";
  text: string;
  editedAt: string | null;
  parentId?: string | null;
  reactions: Reaction[];
};

export type ActivityLogItem = Base & {
  type: "activity";
  action: string;
  meta?: Record<string, string>;
};

export type NoteActivityItem = CommentItem | ActivityLogItem;

//drag
export type DragState = { id: string; height: number } | null;

export type DropTarget =
  | { columnId: string; noteId: string | null; after: boolean }
  | null;

//search
export type SearchResults = {
  boards: { id: string; title: string }[];
  notes: { id: string; title: string; boardId: string; boardTitle: string; snippet: string }[];
};