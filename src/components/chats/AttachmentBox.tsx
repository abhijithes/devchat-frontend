import { FileText, FileSpreadsheet, FileType, FileArchive, Download } from "lucide-react";
import DialogueBox from "../dailogue-box/dialogueBox";
import { useState } from "react";
import type { MessageFile } from "../../constant/messages";
import WaveformPlayer from "../chat-window/WaveformPlayer";

const isImageFile = (file: MessageFile) => file.type === "image" || /\.(jpg|jpeg|png|webp|gif)$/i.test(file.url);
const isAudioFile = (file: MessageFile) => file.type === "audio";

const getDocMeta = (file: MessageFile) => {
    const ext = file.originalName?.split(".").pop()?.toLowerCase();

    switch (ext) {
        case "pdf":
            return { label: "PDF", color: "bg-red-100 text-red-600", icon: FileType };
        case "doc":
        case "docx":
            return { label: "DOC", color: "bg-blue-100 text-blue-600", icon: FileText };
        case "xls":
        case "xlsx":
            return {
                label: "XLS",
                color: "bg-green-100 text-green-600",
                icon: FileSpreadsheet,
            };
        case "zip":
            return { label: "ZIP", color: "bg-yellow-100 text-yellow-700", icon: FileArchive };
        default:
            return { label: "FILE", color: "bg-gray-100 text-gray-600", icon: FileText };
    }
};

const AttachmentBox = ({ files }: { files?: MessageFile[] }) => {
    const [openedImage, setOpenedImage] = useState<string | null>(null);

    if (!files || files.length === 0) return null;
    const images = files.filter(isImageFile);
    const audioFiles = files.filter(isAudioFile);
    const documents = files.filter((f) => !isImageFile(f) && !isAudioFile(f));

    const handleDownload = async (url: string, fileName?: string) => {
        try {
            const response = await fetch(url, { mode: "cors" });
            const blob = await response.blob();

            const blobUrl = window.URL.createObjectURL(blob);
            const a = document.createElement("a");

            a.href = blobUrl;
            a.download = fileName || "attachment";
            document.body.appendChild(a);
            a.click();

            document.body.removeChild(a);
            window.URL.revokeObjectURL(blobUrl);
        } catch (error) {
            console.error("Download failed:", error);
        }
    };

    return (
        <div className="w-full space-y-2 pb-2">
            {/* 🔊 Audio / Voice Messages */}
            {audioFiles.length > 0 && (
                <div className="flex flex-col gap-2">
                    {audioFiles.map((file, index) => (
                        <div key={index} className="flex flex-col gap-1 p-3 pb-0 rounded-lg w-65 sm:w-80">
                            {file.waveform && file.waveform.length > 0 ? (
                                <WaveformPlayer src={file.url} waveform={file.waveform} duration={file.duration} />
                            ) : (
                                <audio controls src={file.url} className="w-full h-8" preload="metadata" />
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* 🖼 Images */}
            {images.length > 0 && (
                <div className="w-full max-h-60 md:w-100 lg:max-h-140 rounded-lg overflow-hidden">
                    <div
                        className={`grid w-full h-full gap-1 ${
                            images.length === 1
                                ? "grid-cols-1"
                                : images.length === 2
                                  ? "grid-cols-2"
                                  : "grid-cols-2 grid-rows-2"
                        }`}
                    >
                        {images.slice(0, 4).map((file, index) => (
                            <button
                                type="button"
                                key={index}
                                aria-label="Open the picture"
                                onClick={() => setOpenedImage(file.url)}
                                className={`relative rounded-lg overflow-hidden ${
                                    images.length === 3 && index === 0 ? "row-span-2" : ""
                                }`}
                            >
                                <img
                                    src={file.url}
                                    alt={`attachment-${index}`}
                                    className="w-full h-full object-cover"
                                />
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* 📄 Documents */}
            {documents.length > 0 && (
                <div className="flex flex-col gap-2">
                    {documents.map((file, index) => {
                        const meta = getDocMeta(file);
                        const Icon = meta.icon;

                        return (
                            <div
                                key={index}
                                className={`flex items-center justify-between p-3 rounded-lg border ${meta.color}`}
                            >
                                {/* Open document */}
                                <a
                                    href={file.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-3 flex-1 hover:opacity-90"
                                >
                                    <Icon className="w-6 h-6" />
                                    <div className="flex flex-col">
                                        <span className="text-sm font-semibold">{meta.label}</span>
                                        <span className="text-xs truncate max-w-[220px]">
                                            {file.originalName || "Document"}
                                        </span>
                                    </div>
                                </a>

                                {/* Download document */}
                                <button
                                    type="button"
                                    aria-label={`Download ${file.originalName || "the document"}`}
                                    className="cursor-pointer hover:opacity-70"
                                    onClick={() => handleDownload(file.url, file.originalName)}
                                >
                                    <Download className="w-5 h-5" />
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {openedImage && (
                <DialogueBox onClose={() => setOpenedImage(null)} className="rounded-lg" noPadding>
                    <div className="flex-1 flex justify-end mr-10 m-1">
                        <button
                            type="button"
                            aria-label="Download the picture"
                            className="cursor-pointer"
                            onClick={() => handleDownload(openedImage)}
                        >
                            <Download />
                        </button>
                    </div>
                    <img
                        src={openedImage}
                        alt="attachment"
                        className="max-w-full max-h-[80vh] object-contain min-w-[30vw]"
                    />
                </DialogueBox>
            )}
        </div>
    );
};

export default AttachmentBox;
