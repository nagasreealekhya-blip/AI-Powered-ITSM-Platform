import { BadRequestException } from '@nestjs/common';
import path from 'path';

/**
 * Attachment allowlist. Anything not explicitly allowed is rejected, which
 * blocks executable/script payloads (.exe, .bat, .ps1, .js, ...) by default.
 * Files are stored with random names and served through the access-controlled
 * download endpoint with `Content-Disposition: attachment`.
 */
const ALLOWED_EXTENSIONS = new Set([
  // Documents
  '.pdf', '.txt', '.md', '.csv', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  // Images
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp',
  // Archives
  '.zip',
]);

const ALLOWED_MIME_PREFIXES = ['image/', 'text/', 'application/pdf'];

export function attachmentFileFilter(
  _req: unknown,
  file: Express.Multer.File,
  cb: (error: Error | null, acceptFile: boolean) => void,
): void {
  const original = file.originalname ?? '';
  const ext = path.extname(original).toLowerCase();

  if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
    return cb(new BadRequestException(`File type "${ext || 'unknown'}" is not allowed. Allowed: documents, images and .zip archives.`), false);
  }

  // Light MIME sanity check: images must look like images; everything else
  // must be text-ish or a PDF. (Full content sniffing / AV scanning is a
  // documented production hardening task.)
  const mime = (file.mimetype ?? '').toLowerCase();
  const isImage = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp'].includes(ext);
  if (isImage && !mime.startsWith('image/')) {
    return cb(new BadRequestException('The uploaded file content does not match its image extension'), false);
  }
  if (!isImage && mime && !ALLOWED_MIME_PREFIXES.some((p) => mime.startsWith(p)) && !mime.includes('officedocument') && !mime.includes('msword') && !mime.includes('zip')) {
    return cb(new BadRequestException(`Content type "${mime}" does not match the allowed file types`), false);
  }

  cb(null, true);
}
