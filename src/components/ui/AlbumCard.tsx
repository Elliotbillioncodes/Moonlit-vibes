import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ALBUM_SPRING, AlbumArtwork } from '@/src/components/ui/AlbumArtwork';
import { useHaptics } from '@/src/hooks/useHaptics';
import type { Album } from '@/src/types/music';

interface AlbumCardProps {
  album: Album;
  layoutPrefix?: string;
}

export function AlbumCard({ album, layoutPrefix = 'grid' }: AlbumCardProps) {
  const navigate = useNavigate();
  const { trigger } = useHaptics();

  const handleOpen = () => {
    trigger('albumOpen');
    navigate(`/album/${album.id}?from=${layoutPrefix}`);
  };

  return (
    <motion.button
      type="button"
      onClick={handleOpen}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.97 }}
      transition={ALBUM_SPRING}
      className="group text-left rounded-2xl bg-[#171629]/80 border border-white/5 hover:border-[#A78BFA]/35 p-3 space-y-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A78BFA]"
    >
      <AlbumArtwork
        artwork={album.artwork}
        title={album.title}
        layoutId={`album-cover-${layoutPrefix}-${album.id}`}
        size="md"
        roundedClass="rounded-xl"
      />
      <div className="space-y-1 min-w-0">
        <motion.h3
          layoutId={`album-title-${layoutPrefix}-${album.id}`}
          transition={ALBUM_SPRING}
          className="text-sm font-semibold text-[#F4F1FA] truncate group-hover:text-[#A78BFA] transition-colors"
        >
          {album.title}
        </motion.h3>
        <p className="text-xs text-[#E9D5FF]/70 truncate">
          {album.artistName} · {album.releaseYear}
        </p>
        <p className="text-[11px] text-[#E9D5FF]/45 truncate">
          {album.genre} · {album.isDevelopmentData ? 'Development data' : album.attribution}
        </p>
      </div>
    </motion.button>
  );
}
