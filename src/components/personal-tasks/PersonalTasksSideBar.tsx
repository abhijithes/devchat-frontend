import { lazy, Suspense } from "react";
import { usePersonalTasks } from "../../contexts/PersonalTasksContext";
import DvcSideBar from "../dvc-side-bar/DvcSideBar";

const PersonalTasks = lazy(() => import("./PersonalTasks"));

const PersonalTasksSideBar = () => {
  const { window, setWindow } = usePersonalTasks();
  return (
    <DvcSideBar
      active={window}
      onClose={() => setWindow(false)}
      title="Personal Tasks"
    >
      <Suspense>
        <PersonalTasks />
      </Suspense>
    </DvcSideBar>
  );
};

export default PersonalTasksSideBar;
