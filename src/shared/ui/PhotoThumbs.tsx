import type { Photo } from '../types';
import { formatDateTime } from './format';
import { useSignedUrls } from './useSignedUrls';

// 写真の小さい画像を並べる。押すと詳しく見る

export function PhotoThumbs({
  photos,
  onOpen,
  caption,
}: {
  photos: Photo[];
  onOpen: (photo: Photo) => void;
  caption?: (photo: Photo) => string;
}) {
  const urls = useSignedUrls(
    'photos',
    photos.map((p) => p.thumb_path),
  );
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {photos.map((photo) => {
        const url = urls.get(photo.thumb_path);
        return (
          <li key={photo.id}>
            <button
              type="button"
              onClick={() => onOpen(photo)}
              className="block w-full overflow-hidden rounded-lg border border-gray-200 bg-white text-left hover:border-red-400 focus:ring-2 focus:ring-red-300 focus:outline-none"
            >
              <div className="aspect-[4/3] bg-gray-100">
                {url && <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />}
              </div>
              <span className="block truncate px-2 py-1 text-xs text-gray-700">{caption?.(photo) ?? formatDateTime(photo.taken_at)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
