import { useEffect, useRef, useState, type ChangeEvent } from "react";
import TextSnippetOutlinedIcon from "@mui/icons-material/TextSnippetOutlined";
import { X } from "lucide-react";

const MAX_FILES = 10;

const shortName = ({ name }: File) => (name.length > 15 ? `${name.slice(0, 15)}...` : name);

interface ProjectFilesProps {
    files: File[];
    onChange: (files: File[]) => void;
    disabled: boolean;
}

/** The files that go with a new project. */
export const ProjectFiles = ({ files, onChange, disabled }: ProjectFilesProps) => {
    const inputRef = useRef<HTMLInputElement>(null);

    // An address for each picture, and nothing for other files
    const [previews, setPreviews] = useState<string[]>([]);
    useEffect(() => {
        const urls = files.map((file) => (file.type.startsWith("image/") ? URL.createObjectURL(file) : ""));
        setPreviews(urls);
        return () => urls.forEach((url) => url && URL.revokeObjectURL(url));
    }, [files]);

    const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        const added = Array.from(event.target.files ?? []);
        if (files.length + added.length > MAX_FILES) {
            alert(`Maximum of ${MAX_FILES} files allowed. You currently have ${files.length} files selected.`);
            return;
        }
        onChange([...files, ...added]);
    };

    const removeFile = (index: number) => onChange(files.filter((_, i) => i !== index));

    return (
        <div className="w-full text-xs py-6 md:py-8 lg:py-10 flex flex-col gap-4">
            <input
                type="file"
                ref={inputRef}
                className="hidden"
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx,.txt,image/*"
                multiple
                disabled={disabled || files.length >= MAX_FILES}
            />

            <div className="flex justify-between items-center">
                <button
                    className={`flex items-center w-auto ${
                        disabled || files.length >= MAX_FILES ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                    }`}
                    onClick={() => inputRef.current?.click()}
                    disabled={disabled || files.length >= MAX_FILES}
                >
                    <div className="icon centered w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10">
                        <TextSnippetOutlinedIcon fontSize="large" />
                    </div>
                    <div className="flex flex-col items-start justify-center ml-2">
                        <span>Upload</span>
                        <span className="font-semibold">
                            {files.length > 0
                                ? `${files.length} file${files.length !== 1 ? "s" : ""} selected`
                                : "Documents or Images"}
                        </span>
                        {files.length >= MAX_FILES && (
                            <span className="text-red-500 text-xs">Maximum 10 files reached</span>
                        )}
                    </div>
                </button>
            </div>

            {/* File Previews */}
            {files.length > 0 && (
                <div className="mt-4">
                    <p className="mb-2 font-medium text-sm">Selected Files ({files.length}):</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                        {files.map((file, index) => (
                            <div key={index} className="relative group w-24">
                                {previews[index] ? (
                                    <div className="w-24 h-24 relative">
                                        <img
                                            src={previews[index]}
                                            alt={`Preview ${index + 1}`}
                                            className="w-full h-full object-cover rounded-lg border"
                                        />
                                        <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-50 text-white text-xs p-1 text-center truncate">
                                            {shortName(file)}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="w-24 h-24 bg-gray-100 border rounded-lg flex flex-col items-center justify-center p-2">
                                        <TextSnippetOutlinedIcon className="text-gray-400" />
                                        <span className="text-xs text-gray-600 text-center mt-1 truncate w-full">
                                            {shortName(file)}
                                        </span>
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={() => removeFile(index)}
                                    aria-label={`Remove ${file.name}`}
                                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                                    disabled={disabled}
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
