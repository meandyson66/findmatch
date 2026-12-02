import { accountApi } from './accountApi'

export function savePost(path, { content, scope, board, file, removeMedia }) {
  if (!file) return accountApi(path, { content, scope, board, removeMedia })
  const form = new FormData()
  form.set('content', content)
  if (scope) form.set('scope', scope)
  if (board) form.set('board', board)
  form.set('file', file)
  return accountApi(path, form)
}

export const POST_FILE_TYPES = 'image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm,video/ogg'
