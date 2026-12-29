import { useState } from "react";
import { createPortal } from "react-dom";
import DvcSideBar from "../dvc-side-bar/DvcSideBar";
import DetailedTaskView from "../TaskTable/DetailedTaskView";

/** A task beside the chat it was made in. It fills a phone. */
const TaskPanel = ({ taskId, onClose }: { taskId: string | null; onClose: () => void }) => {
    // The last one stays while the panel slides out.
    const [shownId, setShownId] = useState(taskId);
    if (taskId && taskId !== shownId) setShownId(taskId);

    return createPortal(
        <DvcSideBar active={taskId !== null} onClose={onClose}>
            {shownId && <DetailedTaskView key={shownId} id={shownId} />}
        </DvcSideBar>,
        document.body,
    );
};

export default TaskPanel;
