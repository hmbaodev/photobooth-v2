import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import type { CSSProperties, MouseEvent as ReactMouseEvent } from 'react';

import Webcam from 'react-webcam';

import { frameConfigs } from '../config/frames';

import type { FrameConfig } from '../types/frames';

import type {
  PhotoboothMode,
  Photo,
  Position,
  Sticker,
} from '../types/photobooth';

// Constants

const MAX_PHOTOS = 4;
const STICKER_SIZE = 150;

const stickerOptions = [
  '/assets/stickers/leaf.png',
  '/assets/stickers/sparkles.png',
];

const videoConstraints = {
  width: 953,
  height: 599,
  facingMode: 'user',
};

// Component

export default function Photobooth() {
  // Refs

  const webcamRef = useRef<Webcam | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const countdownIntervalRef = useRef<number | null>(null);

  // State

  const [selectedFrame, setSelectedFrame] =
    useState<FrameConfig | null>(null);

  const [frameImage, setFrameImage] =
    useState<HTMLImageElement | null>(null);

  const [mode, setMode] =
    useState<PhotoboothMode>('photo');

  const [photos, setPhotos] = useState<Photo[]>([]);

  const [photoCount, setPhotoCount] = useState(0);

  const [canTakePhoto, setCanTakePhoto] = useState(true);

  const [draggingPhoto, setDraggingPhoto] =
    useState<number | null>(null);

  const [draggingSticker, setDraggingSticker] =
    useState<number | null>(null);

  const [dragOffset, setDragOffset] = useState<Position>({
    x: 0,
    y: 0,
  });

  const [countdown, setCountdown] =
    useState<number | null>(null);

  const [stickers, setStickers] = useState<Sticker[]>([]);

  const [selectedSticker, setSelectedSticker] =
    useState<number | null>(null);

  // Load frame

  useEffect(() => {
    if (!selectedFrame) {
      setFrameImage(null);
      return;
    }

    const image = new Image();

    image.onload = () => {
      setFrameImage(image);
    };

    image.onerror = () => {
      setFrameImage(null);

      console.error(
        `Failed to load frame: ${selectedFrame.src}`,
      );
    };

    image.src = selectedFrame.src;

    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [selectedFrame]);

  // Draw canvas

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;

    if (!canvas || !frameImage || !selectedFrame) {
      return;
    }

    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    const frameWidth = frameImage.naturalWidth;

    const frameHeight = frameImage.naturalHeight;

    canvas.width = frameWidth;
    canvas.height = frameHeight;

    ctx.clearRect(0, 0, frameWidth, frameHeight);

    // 1. Draw photos into their slots

    photos.forEach((photo) => {
      const slot = selectedFrame.slots[photo.slotIndex];

      if (!slot) return;

      const drawWidth =
        photo.img.naturalWidth * photo.scale;

      const drawHeight =
        photo.img.naturalHeight * photo.scale;

      const drawX = slot.x + photo.offsetX;

      const drawY = slot.y + photo.offsetY;

      ctx.save();

      // Clip to the rectangular slot boundary.
      // The transparent PNG overlay handles irregular shapes.

      ctx.beginPath();

      ctx.rect(
        slot.x,
        slot.y,
        slot.width,
        slot.height,
      );

      ctx.clip();

      ctx.drawImage(
        photo.img,
        drawX,
        drawY,
        drawWidth,
        drawHeight,
      );

      ctx.restore();
    });

    // 2. Draw frame overlay

    // The PNG transparency reveals the photos underneath.

    ctx.drawImage(
      frameImage,
      0,
      0,
      frameWidth,
      frameHeight,
    );

    // 3. Draw stickers

    stickers.forEach((sticker, index) => {
      ctx.drawImage(
        sticker.img,
        sticker.x,
        sticker.y,
        STICKER_SIZE,
        STICKER_SIZE,
      );

      if (index === selectedSticker) {
        ctx.strokeStyle = '#ff7aa2';

        ctx.lineWidth = 4;

        ctx.strokeRect(
          sticker.x,
          sticker.y,
          STICKER_SIZE,
          STICKER_SIZE,
        );
      }
    });
  }, [
    frameImage,
    selectedFrame,
    photos,
    stickers,
    selectedSticker,
  ]);

  // Redraw canvas

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  // Reset application

  const handleBack = () => {
    if (mode === 'decorate') {
      setMode('photo');

      setCanTakePhoto(false);

      setStickers([]);

      setSelectedSticker(null);

      return;
    }

    setSelectedFrame(null);

    setFrameImage(null);

    setPhotos([]);

    setPhotoCount(0);

    setStickers([]);

    setSelectedSticker(null);

    setMode('photo');

    setCanTakePhoto(true);
  };

  // Add photo

  const addPhoto = (image: HTMLImageElement) => {
    if (!selectedFrame || photoCount >= MAX_PHOTOS) {
      return;
    }

    const slot = selectedFrame.slots[photoCount];

    if (!slot) return;

    // Cover scaling

    const scale = Math.max(
      slot.width / image.naturalWidth,
      slot.height / image.naturalHeight,
    );

    const scaledWidth = image.naturalWidth * scale;

    const scaledHeight = image.naturalHeight * scale;

    // Center image inside slot

    const offsetX = (slot.width - scaledWidth) / 2;

    const offsetY = (slot.height - scaledHeight) / 2;

    const newPhoto: Photo = {
      img: image,
      slotIndex: photoCount,
      scale,
      offsetX,
      offsetY,
    };

    setPhotos((current) => [
      ...current,
      newPhoto,
    ]);

    setCanTakePhoto(true);

    const nextCount = photoCount + 1;

    setPhotoCount(nextCount);

    if (nextCount === selectedFrame.slots.length) {
      setMode('decorate');
    }
  };

  // Capture photo

  const takePhotoNow = () => {
    const src = webcamRef.current?.getScreenshot();

    if (!src) {
      setCanTakePhoto(true);
      return;
    }

    const image = new Image();

    image.onload = () => {
      addPhoto(image);
    };

    image.onerror = () => {
      setCanTakePhoto(true);
    };

    image.src = src;
  };

  // Countdown

  const capturePhoto = () => {
    if (!canTakePhoto || countdown !== null) {
      return;
    }

    setCanTakePhoto(false);

    setCountdown(3);

    let current = 3;

    countdownIntervalRef.current = window.setInterval(() => {
      current -= 1;

      if (current <= 0) {
        if (countdownIntervalRef.current !== null) {
          window.clearInterval(countdownIntervalRef.current);

          countdownIntervalRef.current = null;
        }

        setCountdown(null);

        takePhotoNow();
      } else {
        setCountdown(current);
      }
    }, 1000);
  };

  // Upload photo

  const uploadPhoto = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    if (!file || photoCount >= MAX_PHOTOS) {
      event.target.value = '';
      return;
    }

    if (!file.type.startsWith('image/')) {
      event.target.value = '';
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setCanTakePhoto(true);
        return;
      }

      const image = new Image();

      image.onload = () => {
        addPhoto(image);
      };

      image.onerror = () => {
        setCanTakePhoto(true);
      };

      image.src = reader.result;
    };

    reader.onerror = () => {
      setCanTakePhoto(true);
    };

    reader.readAsDataURL(file);

    event.target.value = '';
  };

  // Redo last photo

  const redoLastPhoto = () => {
    if (photos.length === 0) return;

    setPhotos((current) => current.slice(0, -1));

    setPhotoCount((current) => Math.max(0, current - 1));

    setCanTakePhoto(true);

    setMode('photo');
  };

  // Get canvas coordinates

  const getCoords = (
    event: ReactMouseEvent<HTMLCanvasElement>,
  ): Position => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return { x: 0, y: 0 };
    }

    const rect = canvas.getBoundingClientRect();

    return {
      x:
        (event.clientX - rect.left) *
        (canvas.width / rect.width),

      y:
        (event.clientY - rect.top) *
        (canvas.height / rect.height),
    };
  };

  // Mouse down

  const handleMouseDown = (
    event: ReactMouseEvent<HTMLCanvasElement>,
  ) => {
    const { x, y } = getCoords(event);

    if (mode === 'photo' && selectedFrame) {
      for (
        let index = photos.length - 1;
        index >= 0;
        index--
      ) {
        const photo = photos[index];

        if (!photo) continue;

        const slot = selectedFrame.slots[photo.slotIndex];

        if (!slot) continue;

        // Select by slot bounds so even a cropped
        // part of the photo can be repositioned.

        const insideSlot =
          x >= slot.x &&
          x <= slot.x + slot.width &&
          y >= slot.y &&
          y <= slot.y + slot.height;

        if (insideSlot) {
          setDraggingPhoto(index);

          setDragOffset({
            x: x - slot.x - photo.offsetX,
            y: y - slot.y - photo.offsetY,
          });

          return;
        }
      }
    }

    if (mode === 'decorate') {
      for (
        let index = stickers.length - 1;
        index >= 0;
        index--
      ) {
        const sticker = stickers[index];

        if (!sticker) continue;

        const insideSticker =
          x >= sticker.x &&
          x <= sticker.x + STICKER_SIZE &&
          y >= sticker.y &&
          y <= sticker.y + STICKER_SIZE;

        if (insideSticker) {
          setDraggingSticker(index);

          setSelectedSticker(index);

          setDragOffset({
            x: x - sticker.x,
            y: y - sticker.y,
          });

          return;
        }
      }

      setSelectedSticker(null);
    }
  };

  // Mouse move

  const handleMouseMove = (
    event: ReactMouseEvent<HTMLCanvasElement>,
  ) => {
    const { x, y } = getCoords(event);

    // Drag photo

    if (
      draggingPhoto !== null &&
      mode === 'photo' &&
      selectedFrame
    ) {
      setPhotos((current) => {
        const updated = [...current];

        const photo = updated[draggingPhoto];

        if (!photo) return current;

        const slot = selectedFrame.slots[photo.slotIndex];

        if (!slot) return current;

        const drawWidth =
          photo.img.naturalWidth * photo.scale;

        const drawHeight =
          photo.img.naturalHeight * photo.scale;

        const minOffsetX = slot.width - drawWidth;

        const minOffsetY = slot.height - drawHeight;

        const nextOffsetX =
          x - slot.x - dragOffset.x;

        const nextOffsetY =
          y - slot.y - dragOffset.y;

        updated[draggingPhoto] = {
          ...photo,

          offsetX: Math.min(
            Math.max(nextOffsetX, minOffsetX),
            0,
          ),

          offsetY: Math.min(
            Math.max(nextOffsetY, minOffsetY),
            0,
          ),
        };

        return updated;
      });
    }

    // Drag sticker

    if (
      draggingSticker !== null &&
      mode === 'decorate'
    ) {
      setStickers((current) => {
        const updated = [...current];

        const sticker = updated[draggingSticker];

        if (!sticker) return current;

        updated[draggingSticker] = {
          ...sticker,

          x: x - dragOffset.x,

          y: y - dragOffset.y,
        };

        return updated;
      });
    }
  };

  // Mouse up

  const handleMouseUp = () => {
    setDraggingPhoto(null);

    setDraggingSticker(null);
  };

  // Add sticker

  const addSticker = (src: string) => {
    const image = new Image();

    image.onload = () => {
      setStickers((current) => [
        ...current,
        {
          img: image,
          x: 400,
          y: 100,
        },
      ]);
    };

    image.onerror = () => {
      console.error(`Failed to load sticker: ${src}`);
    };

    image.src = src;
  };

  // Delete selected sticker

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.key === 'Delete' || event.key === 'Backspace') &&
        selectedSticker !== null &&
        mode === 'decorate'
      ) {
        setStickers((current) =>
          current.filter(
            (_, index) => index !== selectedSticker,
          ),
        );

        setSelectedSticker(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedSticker, mode]);

  // Download photo

  const downloadPhoto = () => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const link = document.createElement('a');

    link.href = canvas.toDataURL('image/png');

    link.download = 'photo-strip.png';

    link.click();
  };

  // Cleanup countdown

  useEffect(() => {
    return () => {
      if (countdownIntervalRef.current !== null) {
        window.clearInterval(countdownIntervalRef.current);
      }
    };
  }, []);

  // Styles

  const centerCol: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 20,
    width: '100%',
  };

  const topBar: CSSProperties = {
    width: '100%',
    maxWidth: 700,
    minHeight: 60,
    position: 'relative',
    marginBottom: 20,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };

  const buttonStyle: CSSProperties = {
    padding: '10px 20px',
    fontSize: 20,
    cursor: 'pointer',
    fontFamily: 'CantikaCute',
    color: '#8c5b4a',
    border: '2px solid #8c5b4a',
    borderRadius: 8,
    background: 'white',
  };

  const frameThumb: CSSProperties = {
    width: 140,
    height: 300,
    objectFit: 'contain',
    cursor: 'pointer',
    borderRadius: 12,
    boxShadow: '0 8px 8px rgba(0,0,0,0.15)',
    transition: 'transform 0.25s ease, box-shadow 0.25s ease',
  };

  const titleBar: CSSProperties = {
    margin: 0,
    lineHeight: '60px',
    textAlign: 'center',
    width: '100%',
  };

  const mainContent: CSSProperties = {
    width: '100%',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
  };

  // Render

  return (
    <div style={centerCol}>
      {/* Header */}

      <div style={topBar}>
        {selectedFrame && (
          <button
            type="button"
            style={{
              ...buttonStyle,
              position: 'absolute',
              left: 0,
              top: 10,
              height: 40,
              padding: '0 16px',
              lineHeight: '40px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onClick={handleBack}
          >
            ← Back
          </button>
        )}

        <h1 style={titleBar}>
          {!selectedFrame
            ? '₊✩‧₊˚ Select a frame ౨ৎ ˚₊✩‧₊'
            : mode === 'photo'
              ? '⋆｡‧˚ʚ Smile :) ɞ˚‧｡⋆'
              : '. ݁₊ ⊹ . ݁ Let’s decorate . ⊹ ₊ ݁.'}
        </h1>
      </div>

      {/* Main content */}

      <div style={mainContent}>
        {!selectedFrame ? (
          // Frame selection

          <div className="frame-selection">
            {frameConfigs.map((frame) => (
              <img
                key={frame.id}
                src={frame.src}
                alt={frame.name}
                title={frame.name}
                onClick={() => {
                  setFrameImage(null);

                  setSelectedFrame(frame);

                  setPhotos([]);

                  setPhotoCount(0);

                  setStickers([]);

                  setSelectedSticker(null);

                  setMode('photo');

                  setCanTakePhoto(true);
                }}
                onMouseEnter={(event) => {
                  event.currentTarget.style.transform =
                    'scale(1.05)';

                  event.currentTarget.style.boxShadow =
                    '0 12px 30px rgba(255,122,162,0.45)';
                }}
                onMouseLeave={(event) => {
                  event.currentTarget.style.transform = 'scale(1)';

                  event.currentTarget.style.boxShadow =
                    '0 8px 8px rgba(0,0,0,0.15)';
                }}
                style={frameThumb}
              />
            ))}
          </div>
        ) : (
          // Photo editor

          <div className="photobooth-editor">
            {/* Controls */}

            <div className="photobooth-controls">
              {mode === 'photo' && (
                <>
                  {/* Webcam */}

                  <div className="webcam-container">
                    <Webcam
                      audio={false}
                      ref={webcamRef}
                      screenshotFormat="image/png"
                      videoConstraints={videoConstraints}
                      mirrored
                      style={{
                        width: '100%',
                        borderRadius: 12,
                      }}
                    />

                    {/* Countdown */}

                    {countdown !== null && (
                      <div className="countdown-overlay">
                        {countdown}
                      </div>
                    )}
                  </div>

                  {/* Photo buttons */}

                  <div className="photo-buttons">
                    {canTakePhoto && photoCount < MAX_PHOTOS && (
                      <>
                        <button
                          type="button"
                          style={buttonStyle}
                          onClick={capturePhoto}
                        >
                          Take Photo
                        </button>

                        <label
                          style={{
                            ...buttonStyle,
                            cursor: 'pointer',
                          }}
                        >
                          Upload

                          <input
                            type="file"
                            accept="image/*"
                            onChange={uploadPhoto}
                            style={{ display: 'none' }}
                          />
                        </label>
                      </>
                    )}

                    {photoCount > 0 && (
                      <button
                        type="button"
                        style={{
                          ...buttonStyle,
                          fontSize: 22,
                          padding: '4px 10px',
                        }}
                        onClick={redoLastPhoto}
                      >
                        ⟳
                      </button>
                    )}
                  </div>

                  <p className="photo-progress">
                    {photoCount} / {selectedFrame.slots.length} photos
                  </p>
                </>
              )}

              {/* Stickers */}

              {mode === 'decorate' && (
                <div className="sticker-options">
                  <p>Choose your stickers</p>

                  {stickerOptions.map((src) => (
                    <img
                      key={src}
                      src={src}
                      alt="Sticker"
                      onClick={() => addSticker(src)}
                    />
                  ))}

                  <p className="sticker-hint">
                    Select a sticker and press Delete to remove it.
                  </p>
                </div>
              )}
            </div>

            {/* Canvas */}

            <div className="canvas-container">
              {!frameImage ? (
                <div className="frame-loading">
                  Loading frame...
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  className="photo-canvas"
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={handleMouseUp}
                />
              )}

              {mode === 'decorate' && frameImage && (
                <div className="download-container">
                  <button
                    type="button"
                    style={buttonStyle}
                    onClick={downloadPhoto}
                  >
                    Download
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
