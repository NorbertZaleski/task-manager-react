import { createPortal } from "react-dom";
import { Download, ExternalLink, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "./Button";

export type ImageMeta = {
    src: string;
    name?: string | null;
    size?: number | null;
    addedAt?: number | null;
};

function formatBytes(b: number) {
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1024 / 1024).toFixed(2)} MB`;
}

function estimateDataUrlSize(src: string) {
    const i = src.indexOf(",");
    return i === -1 ? null : Math.round(((src.length - i - 1) * 3) / 4);
}

const formatDate = (ts: number) =>
    new Intl.DateTimeFormat("en-GB", {
        day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    }).format(ts);

function ImagePreview({ image, onClose, onDelete }: { image: ImageMeta; onClose: () => void, onDelete: () => void }) {
    const [dims, setDims] = useState<{ w: number; h: number } | null>(null);

    const openInNewTab = async () => {
        const blob = await (await fetch(image.src)).blob();
        window.open(URL.createObjectURL(blob), "_blank", "noopener");
    };

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                onClose();
            }
        };
        document.addEventListener("keydown", onKey, true);
        return () => document.removeEventListener("keydown", onKey, true);
    }, [onClose]);

    const size = image.size ?? estimateDataUrlSize(image.src);
    const stop = (e: React.SyntheticEvent) => e.stopPropagation();

    return createPortal(
        <div
            className="fixed inset-0 z-1000 flex flex-col bg-black/70 backdrop-blur-sm"
            onClick={(e) => { e.stopPropagation(); onClose(); }}
            onMouseDown={stop}
            onDoubleClick={stop}
        >
            <Button
                variant="ghost_small"
                aria-label="Close preview"
                onClick={(e) => { e.stopPropagation(); onClose(); }}
                className="absolute top-4 right-4 hover:bg-white/10"
            >
                <X size={20} />
            </Button>

            <div className="flex-1 min-h-0 flex items-center justify-center p-6">
                <img
                    src={image.src}
                    alt={image.name ?? ""}
                    onClick={stop}
                    onLoad={(e) => setDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                    className="max-w-full max-h-full object-contain rounded shadow-2xl"
                />
            </div>

            <div onClick={stop} className="px-6 pt-4 pb-5 flex flex-col items-center gap-2 bg-black/70 text-white">
                <h2 className="text-2xl font-bold">{image.name || "Image"}</h2>

                <p className="text-sm text-white/80">
                    {image.addedAt != null && <>Added {formatDate(image.addedAt)} • </>}
                    {size != null && formatBytes(size)}
                    {dims && <> • {dims.w} × {dims.h} px</>}
                </p>

                <div className="flex items-center gap-3 mt-2 text-sm">
                    <button type="button" onClick={openInNewTab}
                        className="flex items-center gap-2 px-3 py-1.5 rounded text-white/90 hover:bg-white/10 cursor-pointer">
                        <ExternalLink size={16} /> Open in a new window
                    </button>

                    <a href={image.src} download={image.name || "image"}
                        className="flex items-center gap-2 px-3 py-1.5 rounded border border-white/30 text-white/90 hover:bg-white/10 cursor-pointer">
                        <Download size={16} /> Download
                    </a>

                    {onDelete && (
                        <button type="button" onClick={onDelete}
                            className="flex items-center gap-2 px-3 py-1.5 rounded text-white/90 hover:bg-white/10 cursor-pointer">
                            <Trash2 size={16} /> Delete
                        </button>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
}

export default ImagePreview;