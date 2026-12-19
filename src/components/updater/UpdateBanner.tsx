import React from 'react';
import { Download } from 'lucide-react';
import type { UpdateManifest } from '../../services/updateService';

interface UpdateBannerProps {
  manifest: UpdateManifest;
  forced: boolean;
  onOpen: () => void;
  onDismiss: () => void;
}

export const UpdateBanner: React.FC<UpdateBannerProps> = ({ manifest, forced, onOpen, onDismiss }) => (
  <div className="fixed inset-x-4 top-[calc(1rem+env(safe-area-inset-top,0px))] z-[90] mx-auto flex max-w-lg items-center justify-between gap-4 rounded-[18px] border border-outline-variant/75 bg-surface-container-lowest p-4 shadow-[0_12px_32px_rgba(74,56,38,0.14)] surface-reveal">
    <div className="min-w-0">
      <p className="text-sm font-bold text-on-surface">Pembaruan v{manifest.version} tersedia</p>
      <p className="truncate text-xs text-on-surface-subtle">{manifest.changelog[0] || 'Perbaikan dan penyempurnaan aplikasi.'}</p>
    </div>
    <div className="flex shrink-0 items-center gap-2">
      {!forced && (
        <button type="button" onClick={onDismiss} className="touch-target min-h-[44px] rounded-full px-3.5 py-2 text-xs font-medium text-on-surface-variant hover:bg-surface-container">
          Nanti
        </button>
      )}
      <button
        type="button"
        onClick={onOpen}
        className="btn-primary-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
      >
        <Download className="h-3.5 w-3.5" />
        Lihat
      </button>
    </div>
  </div>
);
