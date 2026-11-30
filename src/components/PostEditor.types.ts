export interface PostEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  showFormatting: boolean;
  focusRequest?: number;
  placeholder?: string;
  onImages?: (uris: string[]) => void;
}
