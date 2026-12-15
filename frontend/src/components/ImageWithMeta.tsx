import Image from "@tiptap/extension-image";

const ImageWithMeta = Image.extend({
    addAttributes() {
        return {
            ...this.parent?.(),
            name: {
                default: null,
                parseHTML: (el) => el.getAttribute("data-name"),
                renderHTML: (a) => (a.name ? { "data-name": a.name } : {}),
            },
            size: {
                default: null,
                parseHTML: (el) => {
                    const v = el.getAttribute("data-size");
                    return v ? Number(v) : null;
                },
                renderHTML: (a) => (a.size ? { "data-size": String(a.size) } : {}),
            },
            addedAt: {
                default: null,
                parseHTML: (el) => {
                    const v = el.getAttribute("data-added-at");
                    return v ? Number(v) : null;
                },
                renderHTML: (a) => (a.addedAt ? { "data-added-at": String(a.addedAt) } : {}),
            },
        };
    },
});

export default ImageWithMeta;