import { X } from "lucide-react";
import avatar from "../../assets/avatar.jpg";

const ProfileFullView = ({ src, onClose }: { src?: string; onClose: () => void }) => {
  return (
    // A click beside the picture closes it. The button does the same for the keyboard.
    <div
      onClick={onClose}
      className="w-full h-screen bg-overlay/50 grid place-items-center-safe fixed top-0 left-0 z-40"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="View profile"
        onClick={(e) => e.stopPropagation()}
        className=" w-full md:w-md h-[50vh]  bg-white flex flex-col items-center  rounded-md border border-zinc-500 shadow-2xl overflow-hidden"
      >
        <div className="w-full h-10  flex items-center justify-between p-4  ">
          <h1 className="font-semibold">View profile</h1>
          <button type="button" aria-label="Close" onClick={onClose} className="cursor-pointer">
            <X />
          </button>
        </div>
        <div className="w-full h-full  ">
          <img src={src || avatar} alt="Profile image" className="w-full h-full object-cover  " />
        </div>
      </div>
    </div>
  );
};

export default ProfileFullView;
