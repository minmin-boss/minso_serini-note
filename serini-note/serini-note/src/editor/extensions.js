import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Highlight from '@tiptap/extension-highlight'
import Placeholder from '@tiptap/extension-placeholder'
import Table from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import { CopyBlock, ImageSlot, StoredImage } from './nodes'

export function extensions({ editable, uploadable = editable }) {
  return [
    StarterKit.configure({ codeBlock: false, heading: { levels: [2, 3] } }),
    Link.configure({ openOnClick: !editable, autolink: true, protocols: ['http', 'https', 'mailto'], HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' } }),
    // 여러 색 형광펜: 색은 mark 의 color 속성에 저장됩니다. 색이 없는 기존 형광펜은 노랑으로 보입니다.
    Highlight.configure({ multicolor: true }),
    Table.configure({ resizable: false }),
    TableRow, TableHeader, TableCell,
    StoredImage,
    ImageSlot.configure({ uploadable }),
    CopyBlock,
    ...(editable ? [Placeholder.configure({ placeholder: '내용을 입력하세요. 캡처 이미지는 붙여넣기(Ctrl+V)로 넣을 수 있습니다.' })] : []),
  ]
}
