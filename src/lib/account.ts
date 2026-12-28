import { queryOptions } from "@tanstack/react-query";
import { getMyAccountFn } from "./local-customers.functions";

// null means nobody is logged in.
export const accountQueryOptions = queryOptions({
  queryKey: ["my-account"],
  queryFn: () => getMyAccountFn(),
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  retry: false,
});
