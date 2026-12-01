import React, { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import Placeholder from '@tiptap/extension-placeholder';
import { PostEditorProps } from './PostEditor.types';

export default function PostEditor({ value, onChange, disabled, focusRequest, onImages, placeholder, showFormatting }: PostEditorProps) {
  const change = useRef(onChange);
  const addImages = useRef(onImages);
  change.current = onChange;
  addImages.current = onImages;
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [linkError, setLinkError] = useState('');
  const [more, setMore] = useState(false);
  const hasCustomPlaceholder = placeholder !== undefined;
  const placeholderStyle: (React.CSSProperties & { '--pond-weekly-question': string }) | undefined =
    hasCustomPlaceholder ? { '--pond-weekly-question': JSON.stringify(placeholder) } : undefined;
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, underline: false,
        link: { openOnClick: false, defaultProtocol: 'https', protocols: ['http', 'https', 'mailto'] } }),
      Markdown,
      Placeholder.configure(hasCustomPlaceholder ? {
        placeholder: '',
        emptyEditorClass: '',
        emptyNodeClass: 'pond-weekly-placeholder-node',
        includeChildren: true,
        showOnlyWhenEditable: false,
      } : { placeholder: 'What’s on your mind?' }),
    ],
    content: value,
    contentType: 'markdown',
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    onUpdate: ({ editor }) => change.current(editor.isEmpty ? '' : editor.getMarkdown()),
    editorProps: {
      attributes: { class: 'pond-prose pond-editor', role: 'textbox', 'aria-label': 'Your post', 'aria-multiline': 'true', spellcheck: 'true',
        ...(hasCustomPlaceholder ? { 'aria-placeholder': placeholder } : {}) },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files || []).filter(file => file.type.startsWith('image/'));
        if (!files.length) return false;
        const uris = files.map(file => URL.createObjectURL(file));
        addImages.current?.(uris);
        return true;
      },
    },
  });

  useEffect(() => {
    if (editor && value !== editor.getMarkdown() && !(editor.isEmpty && !value)) {
      editor.commands.setContent(value, { contentType: 'markdown', emitUpdate: false });
    }
  }, [editor, value]);
  // Changing interactivity is not a writing edit (especially when opening another tab).
  useEffect(() => { editor?.setEditable(!disabled, false); }, [editor, disabled]);
  useEffect(() => { if (focusRequest) editor?.commands.focus('end'); }, [editor, focusRequest]);
  if (!editor) return <div className="pond-editor-loading">Opening your writing space…</div>;

  const tool = (label: string, display: React.ReactNode, active: boolean, action: () => void) =>
    <button key={label} type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled}
      className="pond-format-button" onMouseDown={event => event.preventDefault()} onClick={action}>{display}</button>;

  const applyLink = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) { editor.chain().focus().extendMarkRange('link').unsetLink().run(); setLinkOpen(false); return; }
    const href = /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(href);
      if (!['https:', 'http:', 'mailto:'].includes(parsed.protocol)) throw new Error();
      if (editor.state.selection.empty && !editor.isActive('link')) {
        editor.chain().focus().insertContent({ type: 'text', text: trimmed, marks: [{ type: 'link', attrs: { href } }] }).run();
      } else editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
      setLinkOpen(false);
    } catch { setLinkError('Use a website address or an email link.'); }
  };

  return <div className="pond-editor-shell" style={placeholderStyle}
    data-weekly-placeholder={hasCustomPlaceholder && editor.isEmpty ? '' : undefined}>
    {showFormatting && <div className="pond-format-bar" role="group" aria-label="Text formatting">
      {tool('Bold', <b>B</b>, editor.isActive('bold'), () => editor.chain().focus().toggleBold().run())}
      {tool('Italic', <i>I</i>, editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run())}
      <span className="pond-format-divider" />
      {tool('Bullet list', '• ≡', editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run())}
      {tool('Quote', '“ ”', editor.isActive('blockquote'), () => editor.chain().focus().toggleBlockquote().run())}
      {tool('Link', '↗', editor.isActive('link'), () => {
        setUrl(editor.getAttributes('link').href || ''); setLinkError(''); setLinkOpen(!linkOpen);
      })}
      {tool('More formatting', '···', more, () => setMore(!more))}
      {more && <>
        {tool('Heading', 'H', editor.isActive('heading'), () => editor.chain().focus().toggleHeading({ level: 2 }).run())}
        {tool('Numbered list', '1.', editor.isActive('orderedList'), () => editor.chain().focus().toggleOrderedList().run())}
        {tool('Strikethrough', <s>S</s>, editor.isActive('strike'), () => editor.chain().focus().toggleStrike().run())}
        {tool('Code', '〈〉', editor.isActive('code'), () => editor.chain().focus().toggleCode().run())}
        {tool('Undo', '↶', false, () => editor.chain().focus().undo().run())}
        {tool('Redo', '↷', false, () => editor.chain().focus().redo().run())}
      </>}
    </div>}
    {showFormatting && linkOpen && <form className="pond-link-form" onSubmit={applyLink}>
      <label htmlFor="pond-post-link">Link address</label>
      <input id="pond-post-link" autoFocus value={url} disabled={disabled} placeholder="https://…" onChange={event => setUrl(event.target.value)}
        aria-invalid={Boolean(linkError)}
        onKeyDown={event => { if (event.key === 'Escape') { setLinkOpen(false); editor.commands.focus(); } }} />
      <div><button type="submit" disabled={disabled}>Apply link</button><button type="button" onClick={() => { setLinkOpen(false); editor.commands.focus(); }}>Cancel</button></div>
      {linkError && <span role="alert">{linkError}</span>}
    </form>}
    <EditorContent editor={editor} />
  </div>;
}
