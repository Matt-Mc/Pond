export interface PostEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  showFormatting: boolean;
  focusRequest?: number;
  onImages?: (uris: string[]) => void;
}
