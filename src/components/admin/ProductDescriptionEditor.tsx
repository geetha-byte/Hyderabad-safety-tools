import { useEffect, useRef } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Color from "@tiptap/extension-color";
import { TextStyle } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { Table, TableRow, TableHeader, TableCell } from "@tiptap/extension-table";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Underline from "@tiptap/extension-underline";
import { toast } from "sonner";

const FontSize = Extension.create({
  name: "fontSize",
  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) => element.style.fontSize || null,
            renderHTML: (attributes) =>
              attributes["fontSize"] ? { style: `font-size: ${attributes["fontSize"]}` } : {},
          },
        },
      },
    ];
  },
});

type Props = {
  value: string;
  onChange: (value: string) => void;
  onUploadImage?: (file: File) => Promise<string>;
};

const buttonClass = "rounded border px-2 py-1.5 text-sm hover:bg-muted disabled:opacity-40";

export function ProductDescriptionEditor({ value, onChange, onUploadImage }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Underline,
      TextStyle,
      Color,
      FontSize,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Link.configure({ openOnClick: false, protocols: ["https", "http", "mailto"] }),
      Image.configure({ inline: false, allowBase64: false }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: value || "",
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: {
        class:
          "min-h-[220px] max-w-none p-4 text-sm leading-relaxed focus:outline-none [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:bg-muted [&_th]:p-2 [&_img]:my-3 [&_img]:max-w-full",
      },
    },
  });

  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value || "", { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <div className="min-h-[220px] rounded border p-4 text-sm text-muted-foreground">
        Loading description editor...
      </div>
    );
  }

  async function handleImage(event: React.ChangeEvent<HTMLInputElement>) {
    if (!editor) return;
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !onUploadImage) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Use JPG, PNG or WebP images only.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be smaller than 5 MB.");
      return;
    }

    try {
      const url = await onUploadImage(file);
      editor.chain().focus().setImage({ src: url, alt: file.name }).run();
      toast.success("Description image uploaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image upload failed");
    }
  }

  function insertSpecificationTemplate() {
    if (!editor) return;
    editor
      .chain()
      .focus()
      .insertContent(
        `
        <h3>Product Specifications</h3>
        <table>
          <tbody>
            <tr><th>Specification</th><th>Details</th></tr>
            <tr><td>Product Name</td><td>Enter product name</td></tr>
            <tr><td>Brand</td><td>Enter brand name</td></tr>
            <tr><td>Type</td><td>Enter product type</td></tr>
            <tr><td>Model Type</td><td>Enter model or variant</td></tr>
            <tr><td>Material</td><td>Enter material</td></tr>
            <tr><td>Size</td><td>Enter available sizes</td></tr>
            <tr><td>Colour</td><td>Enter available colours</td></tr>
            <tr><td>Application</td><td>Enter application</td></tr>
            <tr><td>Description</td><td>Enter product details</td></tr>
          </tbody>
        </table>
        <p><strong>Key Features</strong></p>
        <ul><li>Enter product feature</li><li>Enter another feature</li></ul>
      `,
      )
      .run();
  }

  function addLink() {
    if (!editor) return;
    const url = window.prompt("Enter the link URL (https://...)");
    if (!url) return;
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }

  return (
    <div className="space-y-2 sm:col-span-2">
      <div className="flex flex-wrap items-center gap-2 rounded-t border bg-muted/40 p-2">
        <button
          type="button"
          className={buttonClass}
          title="Bold"
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <strong>B</strong>
        </button>
        <button
          type="button"
          className={buttonClass}
          title="Italic"
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <em>I</em>
        </button>
        <button
          type="button"
          className={buttonClass}
          title="Underline"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <u>U</u>
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          H2
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          H3
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          • List
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          1. List
        </button>

        <label className="flex items-center gap-1 text-xs">
          Size
          <select
            className="h-8 rounded border bg-background px-1"
            defaultValue="16px"
            onChange={(event) =>
              editor.chain().focus().setMark("textStyle", { fontSize: event.target.value }).run()
            }
          >
            <option value="12px">12</option>
            <option value="14px">14</option>
            <option value="16px">16</option>
            <option value="18px">18</option>
            <option value="20px">20</option>
            <option value="24px">24</option>
            <option value="28px">28</option>
            <option value="32px">32</option>
          </select>
        </label>

        <label className="flex items-center gap-1 text-xs">
          Text
          <input
            aria-label="Text colour"
            type="color"
            className="h-8 w-8 cursor-pointer rounded border bg-background p-0.5"
            defaultValue="#222222"
            onChange={(event) => editor.chain().focus().setColor(event.target.value).run()}
          />
        </label>

        <label className="flex items-center gap-1 text-xs">
          Background
          <input
            aria-label="Text background colour"
            type="color"
            className="h-8 w-8 cursor-pointer rounded border bg-background p-0.5"
            defaultValue="#fff2a8"
            onChange={(event) =>
              editor.chain().focus().setHighlight({ color: event.target.value }).run()
            }
          />
        </label>

        <button
          type="button"
          className={buttonClass}
          onClick={() => editor.chain().focus().unsetHighlight().run()}
        >
          Clear highlight
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
        >
          Left
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
        >
          Centre
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => editor.chain().focus().setTextAlign("right").run()}
        >
          Right
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => editor.chain().focus().setTextAlign("justify").run()}
        >
          Justify
        </button>
        <button type="button" className={buttonClass} onClick={addLink}>
          Link
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() =>
            editor.chain().focus().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run()
          }
        >
          Insert table
        </button>
        <button type="button" className={buttonClass} onClick={insertSpecificationTemplate}>
          + Specification template
        </button>
        {onUploadImage && (
          <button type="button" className={buttonClass} onClick={() => fileInput.current?.click()}>
            + Image
          </button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleImage}
        />
      </div>

      <div className="rounded-b border border-t-0 bg-background">
        <EditorContent editor={editor} />
      </div>
      <p className="text-xs text-muted-foreground">
        Select text before applying formatting.
        {onUploadImage && " Images must be JPG, PNG or WebP and no larger than 5 MB."}
      </p>
    </div>
  );
}
