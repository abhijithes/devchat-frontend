import { useQuery } from "@tanstack/react-query";
import { useLoader } from "../../contexts/GlobalLoaderContext";
import { getProjectNames } from "../../services/project-service";

/** The names of your own projects and of the ones you are in. */
export const useProjectNames = () => {
  const { showLoader, hideLoader } = useLoader();

  return useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      showLoader();
      try {
        return await getProjectNames();
      } finally {
        hideLoader();
      }
    },
    retry: 1,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};
