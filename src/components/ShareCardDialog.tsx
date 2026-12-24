"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CARD_TYPE_LABEL } from "@/data/cardTypes";
import { IMAGE_HEIGHT, IMAGE_WIDTH, renderCardImage } from "@/lib/cardImage";
import { canShareFile, shareFile } from "@/lib/platform";
import type { Question } from "@/types";
import { track } from "@/utils/track";
import { logger } from "@/utils/logger";
import { ui } from "@/locale/ui";

export interface ShareCard {
  categoryId: string;
  categoryName: string;
  type?: Question["type"];
}

/**
 * Share a card as an image or as text and link. The image is drawn when the dialog opens, not on the
 * click: Safari only opens the share sheet straight from a tap, and people see what they send.
 */
export function ShareCardDialog({
  card,
  text,
  canShareText,
  onShareText,
  onClose,
}: {
  card: ShareCard;
  text: string;
  canShareText: boolean;
  /** False when nothing was shared or copied: the dialog stays open */
  onShareText: () => Promise<boolean>;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const { categoryId, categoryName, type } = card;

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let url = "";
    const label = type && type !== "spoergsmaal" ? CARD_TYPE_LABEL[type] : undefined;
    renderCardImage({ categoryId, categoryName, text, label })
      .then((file) => {
        if (cancelled) return;
        url = URL.createObjectURL(file);
        setImage({ file, url });
      })
      .catch((error) => {
        logger.error("Error drawing the card image:", error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [categoryId, categoryName, type, text]);

  const shareImage = async () => {
    if (!image) return;
    const result = await shareFile(image.file);
    if (result === "afbrudt") return;
    track("Del-billede", { bunke: categoryId });
    onClose();
  };

  const shareText = async () => {
    if (await onShareText()) onClose();
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      onClose={onClose}
      // React events pass through the portal to the card's own handlers
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby={titleId}
      className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-2xl bg-flade p-0 text-blaek shadow-kort backdrop:bg-black/50"
    >
      <div className="p-5">
        <h2 id={titleId} className="text-2xl font-bold">{ui.share.dialogTitle}</h2>
        {failed ? (
          <p className="mt-3 text-blaek-2" role="alert">{ui.share.imageFailed}</p>
        ) : (
          <div className="mx-auto mt-4 aspect-[4/5] max-h-[45dvh] overflow-hidden rounded-xl bg-flade-2 ring-1 ring-streg">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local blob, nothing to optimise
              <img src={image.url} alt={text} width={IMAGE_WIDTH} height={IMAGE_HEIGHT} className="h-full w-full object-contain" />
            ) : (
              <p className="flex h-full items-center justify-center text-blaek-2" role="status">{ui.share.makingImage}</p>
            )}
          </div>
        )}
        <div className="mt-5 space-y-3">
          {!failed && (
            <button
              type="button"
              onClick={shareImage}
              disabled={!image}
              className="min-h-12 w-full rounded-full bg-bord px-4 font-bold text-white disabled:opacity-50 dark:bg-kridt dark:text-kridt-blaek"
            >
              {image && !canShareFile(image.file) ? ui.share.downloadImage : ui.share.image}
            </button>
          )}
          <button type="button" onClick={shareText} className="min-h-12 w-full rounded-full px-4 font-semibold ring-1 ring-streg hover:bg-flade-2">
            {canShareText ? ui.share.text : ui.share.copy}
          </button>
          <button type="button" onClick={onClose} className="min-h-11 w-full rounded-full px-4 font-semibold text-blaek-2 hover:bg-flade-2">
            {ui.report.close}
          </button>
        </div>
      </div>
    </dialog>,
    document.body
  );
}
