import { ReactElement, useState } from "react";
import { Link, NavigateFunction, useNavigate } from "react-router-dom";
import classNames from "classnames";
import { Button, Input, type InputSuggestion } from "@leda/lib/ui";
import { useTheme } from "../../hooks/useTheme";
import { inspectSearchTypes } from "../../lib/search/searchTypes";

interface SearchBarProps {
  initialValue?: string;
  onSearch?: (query: string) => void;
  className?: string;
  logoSize?: "small" | "large";
  autoFocus?: boolean;
}

function searchHandler(navigate: NavigateFunction) {
  return function f(query: string) {
    void navigate(`/query?q=${encodeURIComponent(query)}`);
  };
}

function searchSuggestionLines(query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }

  const { eligible, partial } = inspectSearchTypes(trimmed);
  const lines = eligible.map((item) => item.suggestion);
  for (const item of partial) {
    lines.push(
      `If typed fully, will also search ${item.type.title}: ${item.hint}`,
    );
  }
  return lines;
}

export function SearchBar({
  initialValue = "",
  logoSize = "small",
  onSearch,
  className,
  autoFocus,
}: SearchBarProps): ReactElement {
  const [searchQuery, setSearchQuery] = useState<string>(initialValue);
  const navigate = useNavigate();
  const { effectiveTheme } = useTheme();
  const onSearchHandler = onSearch ?? searchHandler(navigate);
  const logoSrc = effectiveTheme === "dark" ? "/logo-dark.png" : "/logo.png";

  function handleSubmit() {
    if (searchQuery.trim()) {
      onSearchHandler(searchQuery);
    }
  }

  function getSuggestions(value: string): InputSuggestion[] {
    return searchSuggestionLines(value).map((line) => ({ label: line }));
  }

  return (
    <header
      className={classNames(
        "text-center mb-4 w-full max-w-4xl mx-auto",
        { "md:flex md:items-center": logoSize === "small" },
        className,
      )}
    >
      <Link to="/">
        <img
          src={logoSrc}
          alt="LEDA Logo"
          className={classNames({
            "h-32 mx-auto mb-2": logoSize === "large",
            "h-10": logoSize === "small",
          })}
        />
      </Link>
      <div
        className={classNames("w-full", {
          "ml-2": logoSize === "small",
          "max-w-4xl mx-auto": logoSize === "large",
        })}
      >
        <div className="flex items-start w-full">
          <div className="flex-grow min-w-0">
            <Input
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
              }}
              getSuggestions={getSuggestions}
              placeholder="Search for an object..."
              className="h-10 px-2 py-1"
              autoFocus={autoFocus}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  handleSubmit();
                }
              }}
            />
          </div>
          <Button onClick={handleSubmit} className="ml-2 h-10 shrink-0">
            Search
          </Button>
        </div>
      </div>
    </header>
  );
}
