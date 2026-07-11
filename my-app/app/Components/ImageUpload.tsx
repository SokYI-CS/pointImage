"use client";

import React, { useCallback, useRef, useState, useEffect } from "react";
import Image from "next/image";
import { UploadCloud, X, Loader2, FileImage, Plus, Minus, Trash2 } from "lucide-react";

// ---------- Types ----------

interface Dot {
    id: string;
    xPercent: number;
    yPercent: number;
    color: string;
    size: number;
}

interface ImageDropUploadProps {
    /** Max number of files allowed (default 1) */
    maxFiles?: number;
    /** Accepted mime types (default jpg, png, webp) */
    acceptedTypes?: string[];
    /** Max file size in bytes (default 5MB) */
    maxSizeBytes?: number;
    /** Called with the valid File(s) once selected/confirmed */
    onUpload?: (files: File[]) => void;
}

interface PreviewFile {
    file: File;
    previewUrl: string;
}

// ---------- Helpers ----------

// Turns bytes into a readable string like "1.2 MB"
const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function ImageDropUpload({
    maxFiles = 1,
    acceptedTypes = ["image/jpeg", "image/png", "image/webp"],
    maxSizeBytes = 5 * 1024 * 1024, // 5MB
    onUpload,
}: ImageDropUploadProps) {
    const [files, setFiles] = useState<PreviewFile[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Hidden native file input, triggered by clicking the drop zone
    const inputRef = useRef<HTMLInputElement>(null);

    // ---------- Annotation and Zoom states ----------
    const [activeZoomFile, setActiveZoomFile] = useState<PreviewFile | null>(null);
    const [showModal, setShowModal] = useState(false);
    const [annotations, setAnnotations] = useState<Record<string, Dot[]>>({});
    const [selectedColor, setSelectedColor] = useState<string>("#EF4444"); // Default red color preset
    const [selectedSize, setSelectedSize] = useState<number>(12); // Default dot diameter/size in pixels

    // Handles modal closing with transition delay
    const closeModal = useCallback(() => {
        setShowModal(false);
        setTimeout(() => {
            setActiveZoomFile(null);
        }, 300); // Wait for transition animation to complete
    }, []);

    // Escape key press to close modal
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                closeModal();
            }
        };
        if (activeZoomFile) {
            window.addEventListener("keydown", handleKeyDown);
        }
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [activeZoomFile, closeModal]);

    // Animate modal enter transition once active file is selected
    useEffect(() => {
        if (activeZoomFile) {
            const raf = requestAnimationFrame(() => {
                setShowModal(true);
            });
            return () => cancelAnimationFrame(raf);
        }
    }, [activeZoomFile]);

    // Placement of point annotation on image
    const handleImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
        if (!activeZoomFile) return;

        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;

        const newDot: Dot = {
            id: Math.random().toString(36).substring(2, 9),
            xPercent: x,
            yPercent: y,
            color: selectedColor,
            size: selectedSize,
        };

        setAnnotations((prev) => ({
            ...prev,
            [activeZoomFile.previewUrl]: [...(prev[activeZoomFile.previewUrl] || []), newDot],
        }));
    };

    // Remove single annotation dot by ID
    const handleRemoveDot = (dotId: string) => {
        if (!activeZoomFile) return;
        setAnnotations((prev) => ({
            ...prev,
            [activeZoomFile.previewUrl]: (prev[activeZoomFile.previewUrl] || []).filter(
                (dot) => dot.id !== dotId
            ),
        }));
    };

    // Clear all annotation dots for the active file
    const handleClearAllDots = () => {
        if (!activeZoomFile) return;
        if (window.confirm("Are you sure you want to clear all dots for this image?")) {
            setAnnotations((prev) => ({
                ...prev,
                [activeZoomFile.previewUrl]: [],
            }));
        }
    };

    // ---------- Validation ----------

    const validateFile = (file: File): string | null => {
        if (!acceptedTypes.includes(file.type)) {
            return `"${file.name}" is not a supported format. Use JPG, PNG, or WEBP.`;
        }
        if (file.size > maxSizeBytes) {
            return `"${file.name}" is too large. Max size is ${formatFileSize(maxSizeBytes)}.`;
        }
        return null;
    };

    // ---------- Core file handling ----------

    const processFiles = useCallback(
        (fileList: FileList | File[]) => {
            setError(null);
            const incoming = Array.from(fileList);

            // Respect maxFiles — trim if user picked/dropped too many
            const room = maxFiles - files.length;
            if (room <= 0) {
                setError(`You can only upload up to ${maxFiles} image${maxFiles > 1 ? "s" : ""}.`);
                return;
            }
            const toProcess = incoming.slice(0, room);

            const validFiles: PreviewFile[] = [];
            for (const file of toProcess) {
                const validationError = validateFile(file);
                if (validationError) {
                    setError(validationError);
                    continue; // skip invalid file, keep checking the rest
                }
                validFiles.push({ file, previewUrl: URL.createObjectURL(file) });
            }

            if (validFiles.length === 0) return;

            // Simulate a brief "processing" state so the spinner is visible
            // (swap this for your real upload/compress logic if needed)
            setIsUploading(true);
            setTimeout(() => {
                setFiles((prev) => [...prev, ...validFiles]);
                setIsUploading(false);
                onUpload?.(validFiles.map((f) => f.file));
            }, 600);
        },
        [files.length, maxFiles, onUpload, acceptedTypes, maxSizeBytes]
    );

    // ---------- Drag & drop events ----------

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.length) {
            processFiles(e.dataTransfer.files);
        }
    };

    // ---------- Click-to-upload ----------

    const handleZoneClick = async () => {
        // Query camera permission using standard Permissions API (non-intrusive, no prompt)
        if (navigator.permissions && navigator.permissions.query) {
            try {
                const status = await navigator.permissions.query({ name: "camera" as PermissionName });
                if (status.state === "denied") {
                    setError("Camera access denied. You can still choose a photo from your gallery.");
                }
            } catch (err) {
                // Silently bypass permission queries if unsupported or blocked by browser policy
            }
        }
        inputRef.current?.click();
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.length) {
            processFiles(e.target.files);
        }
        // reset so selecting the same file again still fires onChange
        e.target.value = "";
    };

    // ---------- Remove a selected image ----------

    const handleRemove = (index: number) => {
        setFiles((prev) => {
            const updated = [...prev];
            URL.revokeObjectURL(updated[index].previewUrl); // free memory
            updated.splice(index, 1);
            return updated;
        });
    };
    return (
        <div className="flex w-full flex-col gap-4">
            {/* ---------- Drop Zone ---------- */}
            <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={handleZoneClick}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") handleZoneClick();
                }}
                className={`flex h-40 w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 text-center transition-colors sm:h-48 lg:h-56
          ${isDragging
                        ? "border-blue-500 bg-blue-50"
                        : "border-gray-300 bg-gray-50 hover:border-gray-400 hover:bg-gray-100"
                    }`}
            >
                {/* 
                  * Hidden native input — Setting accept="image/*" without a capture attribute 
                  * triggers a native system sheet on mobile (iOS & Android) that allows the user 
                  * to choose between taking a new photo with their camera OR picking an existing photo from their gallery.
                  */}
                <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    multiple={maxFiles > 1}
                    onChange={handleInputChange}
                    className="hidden"
                />

                {isUploading ? (
                    <>
                        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                        <p className="mt-2 text-sm text-gray-500">Uploading…</p>
                    </>
                ) : (
                    <>
                        <UploadCloud className="h-8 w-8 text-gray-400" />
                        <p className="mt-2 text-sm font-medium text-gray-600">
                            Drag & drop or{" "}
                            <span className="text-blue-600 underline">click to upload</span>
                        </p>
                        <p className="mt-1 text-xs text-gray-400">
                            JPG, PNG, or WEBP — up to {formatFileSize(maxSizeBytes)}
                        </p>
                    </>
                )}
            </div>

            {/* ---------- Preview area ---------- */}
            {files.length > 0 && (
                <div className="flex w-full flex-col gap-6 max-w-md mx-auto">
                    {files.map((item, index) => (
                        <div key={item.previewUrl} className="flex flex-col">
                            {/* Large Image Container */}
                            <div
                                onClick={() => setActiveZoomFile(item)}
                                className="relative w-full h-64 sm:h-80 md:h-96 overflow-hidden rounded-lg border border-gray-200 bg-gray-50 shadow-sm cursor-zoom-in group"
                            >
                                <Image
                                    src={item.previewUrl}
                                    alt={item.file.name}
                                    fill
                                    sizes="(max-width: 768px) 100vw, 448px"
                                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                                
                                {/* Remove button — absolute top-right badge */}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleRemove(index);
                                    }}
                                    aria-label={`Remove ${item.file.name}`}
                                    className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 hover:bg-white text-gray-600 hover:text-red-500 shadow-md transition-colors backdrop-blur-sm"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            {/* File info underneath */}
                            <div className="mt-2 min-w-0 px-1">
                                <p className="truncate text-sm font-medium text-gray-800">
                                    {item.file.name}
                                </p>
                                <p className="text-xs text-gray-400">
                                    {formatFileSize(item.file.size)}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* ---------- Error message ---------- */}
            {error && (
                <p className="flex items-center gap-1 text-sm text-red-500">
                    <FileImage className="h-4 w-4" />
                    {error}
                </p>
            )}

            {/* ---------- Zoom & Point Annotation Modal ---------- */}
            {activeZoomFile && (
                <div
                    onClick={closeModal}
                    className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4 transition-all duration-300 ${
                        showModal ? "opacity-100 backdrop-blur-sm" : "opacity-0 backdrop-blur-none"
                    }`}
                >
                    {/* Modal Close Button */}
                    <button
                        type="button"
                        onClick={closeModal}
                        aria-label="Close zoom preview"
                        className="absolute right-4 top-4 z-50 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors shadow-lg"
                    >
                        <X className="h-6 w-6" />
                    </button>

                    {/* Image Annotation Workspace */}
                    <div
                        onClick={(e) => e.stopPropagation()} // Prevent closing modal when interacting inside workspace
                        className={`relative flex flex-col items-center max-w-full max-h-[90vh] transition-transform duration-300 ${
                            showModal ? "scale-100" : "scale-95"
                        }`}
                    >
                        {/* Interactive Image Box */}
                        <div className="relative overflow-hidden rounded-lg shadow-2xl bg-zinc-950 border border-zinc-800">
                            {/* Standard <img> is used to align percentage coordinates perfectly to the visual boundaries without letters-spacing offsets */}
                            <img
                                src={activeZoomFile.previewUrl}
                                alt={activeZoomFile.file.name}
                                onClick={handleImageClick}
                                className="max-w-full max-h-[70vh] md:max-h-[75vh] object-contain cursor-crosshair select-none"
                            />

                            {/* Render annotation dots */}
                            {(annotations[activeZoomFile.previewUrl] || []).map((dot, index) => (
                                <button
                                    key={dot.id}
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation(); // Avoid creating a dot at the same spot
                                        handleRemoveDot(dot.id);
                                    }}
                                    style={{
                                        left: `${dot.xPercent}%`,
                                        top: `${dot.yPercent}%`,
                                        width: `${dot.size}px`,
                                        height: `${dot.size}px`,
                                        backgroundColor: dot.color,
                                        fontSize: `${Math.max(8, Math.round(dot.size * 0.55))}px`,
                                        transform: "translate(-50%, -50%)",
                                        textShadow: "0 1px 2px rgba(0,0,0,0.8), 0 0 1px rgba(0,0,0,0.8)",
                                    }}
                                    title="Click to remove"
                                    className="absolute rounded-full border border-white shadow-md cursor-pointer hover:scale-125 transition-transform group flex items-center justify-center font-bold text-white select-none"
                                >
                                    {index + 1}
                                    {/* Hover "x" indicator */}
                                    <span className="absolute -inset-1.5 rounded-full border border-dashed border-red-500 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-[8px] text-white bg-black/60 font-bold leading-none">
                                        ×
                                    </span>
                                </button>
                            ))}
                        </div>

                        {/* Floating Toolbar Controls */}
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-4 rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-3 text-white shadow-xl max-w-md w-full sm:w-auto">
                            {/* Live Points Counter Badge */}
                            <div className="flex items-center gap-1.5 rounded-full bg-zinc-800 border border-zinc-700 px-3 py-1">
                                <span className="h-2 w-2 rounded-full bg-blue-500" />
                                <span className="text-xs text-zinc-300 font-semibold select-none">
                                    Points: {(annotations[activeZoomFile.previewUrl] || []).length}
                                </span>
                            </div>

                            {/* Separator line */}
                            <div className="h-6 w-px bg-zinc-800" />

                            {/* Preset color swatches */}
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-zinc-400 font-medium">Color:</span>
                                <div className="flex items-center gap-1.5">
                                    {["#EF4444", "#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#000000"].map(
                                        (color) => (
                                            <button
                                                key={color}
                                                type="button"
                                                onClick={() => setSelectedColor(color)}
                                                style={{ backgroundColor: color }}
                                                className={`h-5 w-5 rounded-full border transition-all ${
                                                    selectedColor === color
                                                        ? "border-white scale-125 ring-2 ring-blue-500/50"
                                                        : "border-zinc-700 hover:scale-110"
                                                }`}
                                                aria-label={`Select color ${color}`}
                                            />
                                        )
                                    )}
                                    {/* Custom color picker */}
                                    <div className="relative h-5 w-5 rounded-full overflow-hidden border border-zinc-700 hover:scale-110 transition-transform">
                                        <input
                                            type="color"
                                            value={selectedColor}
                                            onChange={(e) => setSelectedColor(e.target.value)}
                                            className="absolute -inset-1 cursor-pointer h-8 w-8 border-none bg-none p-0"
                                            title="Custom Color"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Separator line */}
                            <div className="hidden sm:block h-6 w-px bg-zinc-800" />

                            {/* Size adjusters */}
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-zinc-400 font-medium">Size:</span>
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedSize((prev) => Math.max(6, prev - 2))}
                                        className="flex h-6 w-6 items-center justify-center rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-750 text-zinc-300 hover:text-white transition-colors"
                                        title="Decrease size"
                                    >
                                        <Minus className="h-3 w-3" />
                                    </button>
                                    <span className="text-xs font-mono w-6 text-center select-none font-semibold">
                                        {selectedSize}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedSize((prev) => Math.min(32, prev + 2))}
                                        className="flex h-6 w-6 items-center justify-center rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-750 text-zinc-300 hover:text-white transition-colors"
                                        title="Increase size"
                                    >
                                        <Plus className="h-3 w-3" />
                                    </button>
                                </div>
                            </div>

                            {/* Separator line */}
                            <div className="h-6 w-px bg-zinc-800" />

                            {/* Clear All Dots */}
                            <button
                                type="button"
                                onClick={handleClearAllDots}
                                className="flex items-center gap-1.5 rounded bg-red-950/40 hover:bg-red-900/60 border border-red-900/50 px-2 py-1 text-xs text-red-200 hover:text-white transition-colors"
                                title="Clear all points"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Clear All</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}