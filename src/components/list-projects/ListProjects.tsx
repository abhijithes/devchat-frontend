import { Link } from "react-router-dom";
import { useProjectNames } from "../project/useProjectNames";

const BrowseProjects = () => {
  const { data } = useProjectNames();
  const projects = data ? [...data.projects, ...data.assignedProjects] : [];

  return (
    <div className="bg-white  rounded-2xl p-2  w-full max-w-md mx-auto">
      <h2 className="text-lg font-semibold mb-4">Available Projects</h2>

      {projects.length === 0 ? (
        <p className="text-zinc-500 text-sm">No projects</p>
      ) : (
        <ul className="flex gap-2 items-center flex-wrap justify-center max-h-64 overflow-y-auto">
          {projects.map((project) => (
            <li key={project._id}>
              <Link
                to={`/project/${project._id}`}
                className="block p-2 px-4 text-white bg-gradient-to-b from-zinc-700 to-zinc-900 hover:scale-95 hover:border border-sky-500 rounded-xl text-sm "
              >
                {project.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default BrowseProjects;
