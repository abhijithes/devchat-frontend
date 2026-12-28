import { useEffect, useState } from "react";
import Spinner from "../loaders/Spinner";
import { FileText, FileSpreadsheet, FileType, FileArchive, X, type LucideIcon } from "lucide-react";

const FILE_TYPE_MAP: Record<string, { label: string; color: string; icon: LucideIcon }> = {
    pdf: {
        label: "PDF",
        color: "bg-red-100 text-red-600 border-red-300",
        icon: FileType,
    },
    doc: {
        label: "DOC",
        color: "bg-blue-100 text-blue-600  border-blue-300",
        icon: FileText,
    },
    docx: {
        label: "DOCX",
        color: "bg-blue-100 text-blue-600  border-blue-300",
        icon: FileText,
    },
    xls: {
        label: "XLS",
        color: "bg-green-100 text-green-600  border-green-300",
        icon: FileSpreadsheet,
    },
    xlsx: {
        label: "XLSX",
        color: "bg-green-100 text-green-600  border-green-300",
        icon: FileSpreadsheet,
    },
    zip: {
        label: "ZIP",
        color: "bg-yellow-100 text-yellow-700  border-yellow-300",
        icon: FileArchive,
    },
    default: {
        label: "FILE",
        color: "bg-gray-100 text-gray-600  border-gray-300",
        icon: FileText,
    },
};

interface FilePreviewProps {
    files: File[];
    removeFile: (index: number) => void;
    isPending: boolean;
}

const ImagePreview = ({ file }: { file: File }) => {
    const [url, setUrl] = useState<string>();

    useEffect(() => {
        const objectUrl = URL.createObjectURL(file);
        setUrl(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [file]);

    return <img src={url} alt={file.name} className="w-full h-full object-cover rounded-lg" />;
};

const DocumentPreview = ({ file }: { file: File }) => {
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const { label, color, icon: Icon } = FILE_TYPE_MAP[extension] ?? FILE_TYPE_MAP.default;

    return (
        <div className={`w-full h-full rounded-lg flex gap-2 items-center justify-center text-center px-2 ${color}`}>
            <div className={`w-16 h-16 border ${color} centered rounded-lg`}>
                <Icon className="w-6 h-6 mb-1" />
            </div>
            <div className="flex-1 flex flex-col">
                <p className="text-[10px] truncate self-start">{file.name}</p>
                <span className="text-xs font-semibold self-start">{label}</span>
            </div>
        </div>
    );
};

export const FilePreview = ({ files, removeFile, isPending }: FilePreviewProps) => (
    <div className="file-preview w-full flex overflow-x-auto">
        {files.map((file, index) => {
            const isImage = file.type.startsWith("image/");
            const size = isImage ? (files.length < 2 ? "h-35 w-35" : "h-20 w-20") : "h-20 w-60";

            return (
                <div key={index} className={`mr-2 mb-2 border border-gray-300 rounded-lg bg-gray-100 relative ${size}`}>
                    <button
                        type="button"
                        aria-label={`Remove ${file.name}`}
                        onClick={() => removeFile(index)}
                        className="absolute top-[2px] right-[2px] cursor-pointer text-black bg-white rounded-full"
                    >
                        <X size={18} />
                    </button>
                    {isPending && (
                        <Spinner style="h-2 w-2 absolute top-[50%] left-[50%] -translate-x-[50%] -translate-y-[50%]" />
                    )}
                    {isImage ? <ImagePreview file={file} /> : <DocumentPreview file={file} />}
                </div>
            );
        })}
    </div>
);
