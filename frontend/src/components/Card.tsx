import { AlignLeft, CheckSquare2, Clock, Eye, MessageSquareText, Paperclip } from "lucide-react";
import { getDueStatus, formatDueDate, dueClassBase, dueStatusClass, getChecklistStatus } from "../utils/dueDate";
import { getTextColor } from "../utils/getTextColor";
import { useLabels } from "../context/LabelsContext";
import type { Note } from "../types/types";
import { useAuth } from "../context/AuthContext";

type CardProps = {
    note: Note;
    onOpen: () => void;
    onDropNote?: (draggedId: string, targetNoteId: string, after: boolean) => void;
    isDragging?: boolean;
    onDragStartNote?: (noteId: string, height: number) => void;
    onDragHover?: (noteId: string, after: boolean) => void;
    onDragEnd?: () => void;
}

function Card({ note, onOpen, onDropNote, isDragging, onDragStartNote, onDragHover, onDragEnd }: CardProps) {
    const { labels, compactLabels, toggleCompactLabels } = useLabels();
    const noteLabels = labels.filter((l) => note.labelIds?.includes(l.id));
    const dueStatus = note.dueDate ? getDueStatus(note.dueDate, note.completed) : null;
    const user = useAuth();
    
    const commentsCount = note.commentsCount ?? 0;
    const items = note.checklists?.flatMap((c)=> c.items) ?? [];
    const doneItemsCount = items.filter((i)=> i.done).length;
    const checklistStatus = getChecklistStatus(items);
    const noteAttachments = note.attachments?.flatMap((a)=> a.id) ?? [];

    return (
        <div
            data-note-id={note.id}
            className={`px-4 py-3 bg-(--card) flex flex-col text-start w-full wrap-break-word rounded-lg gap-1 cursor-grab active:cursor-grabbing
            outline-2 -outline-offset-2 outline-transparent hover:outline-(--border-active-textarea) transition-colors duration-30 ${isDragging ? "hidden" : "" }`}
            draggable
            onDragStart={(e) => {
                e.dataTransfer.setData("note-id", note.id);
                e.dataTransfer.setData("text/plain", note.id);
                e.dataTransfer.effectAllowed = "move";
                const height = e.currentTarget.getBoundingClientRect().height;
                setTimeout(() => onDragStartNote?.(note.id, height), 0);
            }}
            onDragEnd={onDragEnd}
            onDragOver={(e) => {
                if (!e.dataTransfer.types.includes("note-id")) return;
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = "move";
                const rect = e.currentTarget.getBoundingClientRect();
                onDragHover?.(note.id, e.clientY > rect.top + rect.height / 2);
            }}
            onDrop={(e) => {
                if (!e.dataTransfer.types.includes("note-id")) return;
                e.preventDefault();
                e.stopPropagation();
                const draggedId = e.dataTransfer.getData("note-id");
                const rect = e.currentTarget.getBoundingClientRect();
                const after = e.clientY > rect.top + rect.height / 2;
                onDragEnd?.();
                if (!draggedId || draggedId === note.id) return;
                onDropNote?.(draggedId, note.id, after);
            }}
            onClick={onOpen}
        >

            {noteLabels.length > 0 && (
                <div className="flex flex-wrap gap-1 items-center w-full">
                    {noteLabels.map((label) => (
                        <span
                            key={label.id}
                            role="button"
                            title={label.title || undefined}
                            onClick={(e) => {
                                e.stopPropagation();
                                toggleCompactLabels();
                            }}
                            className={`cursor-pointer select-none overflow-hidden max-w-full rounded-sm transition-[height,width,padding] duration-100 ${
                                compactLabels
                                    ? "h-2 w-10"
                                    : `min-h-6 px-2 flex items-center justify-start text-xs font-medium ${
                                        label.title ? "min-w-10" : "min-w-4"
                                    }`
                            }`}
                            style={{ backgroundColor: label.color, color: getTextColor(label.color) }}
                        >
                            {!compactLabels && <span className="truncate min-w-0">{label.title}</span>}
                        </span>
                    ))}
                </div>
            )}

            <p className={`text-md pt-1 ${note.completed ? "line-through text-(--text-mute)" : ""}`}>
                {note.title}
            </p>

            <div className="flex gap-2 pt-1 c items-center text-(--text-mute)">
                {user.user?.id && note.assigneeIds?.includes(user.user.id) && (
                    <Eye size={16} />
                )}

                {note.dueDate && dueStatus && dueStatus !== "completed" && (
                    <span className={`flex items-center gap-1 h-6 ${dueClassBase} ${dueStatusClass[dueStatus]}`}>
                        <Clock size={16} />
                        {formatDueDate(note.dueDate)}
                    </span>
                )}

                {note.content && (
                    <span>
                        <AlignLeft size={16}/>
                    </span>
                )}
                
                {commentsCount>0 && (
                    <span className="flex items-center gap-1 text-sm">
                        <MessageSquareText size={16}/>
                        <span className="leading-none -mt-0.75">{commentsCount}</span>
                    </span>
                )}

                {/*fix for imgs*/}
                {noteAttachments.length>0 && (
                    <span>
                        <Paperclip size={16} />
                    </span>
                )}

                {items.length>0 && (
                    <span className={`flex gap-1 items-center text-sm px-1 py-0.5 rounded-sm ${dueStatusClass[checklistStatus]}
                    `}>
                        <CheckSquare2 size={16}/>
                        <span>{doneItemsCount}/{items.length}</span>
                    </span>
                )}
            </div>

        </div>
    );
}

export default Card;