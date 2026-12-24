import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface LoaderContextType {
  isLoading: boolean;
  showLoader: () => void;
  hideLoader: () => void;
}

const LoaderContext = createContext<LoaderContextType | undefined>(undefined);

export const LoaderProvider = ({ children }: { children: ReactNode }) => {
  const [isLoading, setIsLoading] = useState(false);

  // These two never change, so effects can name them without running again.
  const showLoader = useCallback(() => setIsLoading(true), []);
  const hideLoader = useCallback(() => setIsLoading(false), []);

  const value = useMemo(() => ({ isLoading, showLoader, hideLoader }), [isLoading, showLoader, hideLoader]);
  return <LoaderContext.Provider value={value}>{children}</LoaderContext.Provider>;
};

/** The loader that covers the whole screen. */
export const useLoader = () => {
  const context = useContext(LoaderContext);
  if (!context) throw new Error("useLoader must be used within LoaderProvider");
  return context;
};
