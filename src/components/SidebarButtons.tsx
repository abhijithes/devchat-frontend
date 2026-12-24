import { Link, useParams } from "react-router-dom";
import { errorMessage } from "../utils/error-message";
import { useProjectNames } from "./project/useProjectNames";

/* ============================================================
   Reusable Skeleton Components
   ============================================================ */

/** Skeleton for a single sidebar project button */
const ProjectButtonSkeleton: React.FC<{ width?: string }> = ({ width = "w-3/4" }) => (
  <div className="bg-gradient-to-tr from-white to-zinc-200 px-3 py-2 md:px-4 md:py-2 w-full rounded border border-transparent animate-pulse">
    <div className={`h-4 bg-zinc-300/70 rounded ${width}`} />
  </div>
);

/** Skeleton for a section heading (e.g. "Your projects") */
const HeadingSkeleton: React.FC<{ width?: string }> = ({ width = "w-28" }) => (
  <div className="px-2 mt-2 animate-pulse">
    <div className={`h-4 bg-zinc-300/70 rounded ${width}`} />
  </div>
);

/** Full skeleton block for one project section (heading + N buttons) */
const ProjectSectionSkeleton: React.FC<{
  headingWidth?: string;
  count?: number;
  itemWidths?: string[];
}> = ({ headingWidth = "w-28", count = 3, itemWidths = ["w-3/4", "w-2/3", "w-5/6"] }) => (
  <>
    <HeadingSkeleton width={headingWidth} />
    {Array.from({ length: count }).map((_, i) => (
      <ProjectButtonSkeleton
        key={i}
        width={itemWidths[i % itemWidths.length]}
      />
    ))}
  </>
);

/* ============================================================
   Main Component
   ============================================================ */

const ProjectLink = ({ project }: { project: { _id: string; name: string } }) => {
  const { id } = useParams();
  return (
    <Link
      to={`/project/${project._id}`}
      className={`${
        id === project._id ? "from-blue-100 to-zinc-200" : "from-white to-zinc-200"
      } bg-gradient-to-tr  text-black px-3 py-2 md:px-4 md:py-2 w-full text-left hover:bg-zinc-200 hover:border-zinc-300 transition-all duration-200 block rounded-xl border border-transparent`}
    >
      <span className="truncate block text-sm md:text-base">{project.name}</span>
    </Link>
  );
};

const SidebarButtons = () => {
  const { data: projects, isLoading, isError, error } = useProjectNames();

  const userProjects = projects?.projects || [];
  const assignedProjects = projects?.assignedProjects || [];

  return (
    <div className="flex flex-col gap-2 w-full max-h-full relative z-30 ">
      {/* ================= Loading State (Skeleton) ================= */}
      {isLoading && (
        <div className="flex flex-col gap-2">
          {/* "Your projects" section skeleton */}
          <ProjectSectionSkeleton
            headingWidth="w-28"
            count={3}
            itemWidths={["w-3/4", "w-2/3", "w-5/6"]}
          />

          {/* "Assigned projects" section skeleton */}
          <div className="mt-4 md:mt-6">
            <ProjectSectionSkeleton
              headingWidth="w-36"
              count={3}
              itemWidths={["w-2/3", "w-4/5", "w-3/5"]}
            />
          </div>
        </div>
      )}

      {/* ================= Error State ================= */}
      {isError && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 md:px-4 md:py-2 w-full text-left rounded text-sm">
          {errorMessage(error, "Failed to load projects")}
        </div>
      )}

      {/* ================= Loaded Content ================= */}
      {!isLoading && !isError && (
        <>
          {/* Your Projects Section */}
          <h5 className="font-semibold mt-2 text-sm md:text-base px-2">
            Your projects
          </h5>

          {userProjects.length === 0 && (
            <p className="text-gray-500 px-3 py-2 md:px-4 text-sm">
              No projects found
            </p>
          )}

          {userProjects.map((project) => (
            <ProjectLink key={project._id} project={project} />
          ))}

          {/* Assigned Projects Section */}
          <h5 className="font-semibold mt-4 md:mt-6 text-sm md:text-base px-2">
            Assigned projects
          </h5>

          {assignedProjects.length === 0 && (
            <p className="text-gray-500 px-3 py-2 md:px-4 text-sm">
              No assigned projects
            </p>
          )}

          {assignedProjects.map((project) => (
            <ProjectLink key={project._id} project={project} />
          ))}

          {/* Empty state when no projects at all */}
          {userProjects.length === 0 && assignedProjects.length === 0 && (
            <div className="text-center py-6 px-4">
              <div className="text-gray-400 text-sm md:text-base">
                No projects available. Create your first project to get started.
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default SidebarButtons;
