import sanitizeHtml from "sanitize-html";

type Props = {
  description: string;
  colour?: string | undefined;
};

const allowedTags = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "h2",
  "h3",
  "ul",
  "ol",
  "li",
  "blockquote",
  "span",
  "div",
  "a",
  "img",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
];

const allowedStyles = {
  "*": {
    "font-size": [/^(?:\d{1,2})(?:px|pt|rem|em|%)$/],
    color: [/^(?:#[0-9a-fA-F]{3,8}|[a-zA-Z]{1,20}|rgba?\([0-9.,%\s]+\))$/],
    "background-color": [/^(?:#[0-9a-fA-F]{3,8}|[a-zA-Z]{1,20}|rgba?\([0-9.,%\s]+\))$/],
    "text-align": [/^(?:left|right|center|justify)$/],
  },
};

export function descriptionToText(description: string) {
  return sanitizeHtml(description, {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/\s+/g, " ")
    .trim();
}

export function ProductDescription({ description, colour }: Props) {
  const isHtml = /<\/?[a-z][\s\S]*?>/i.test(description);

  if (isHtml) {
    const safeHtml = sanitizeHtml(description, {
      allowedTags,
      allowedAttributes: {
        a: ["href", "target", "rel"],
        img: ["src", "alt", "width", "height"],
        th: ["colspan", "rowspan"],
        td: ["colspan", "rowspan"],
        "*": ["style"],
      },
      allowedStyles,
      allowedSchemes: ["http", "https", "mailto"],
      allowProtocolRelative: false,
      transformTags: {
        a: sanitizeHtml.simpleTransform("a", {
          target: "_blank",
          rel: "noopener noreferrer",
        }),
      },
    });

    return (
      <div
        className="product-description mt-6 leading-relaxed text-muted-foreground [&_h2]:my-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-foreground [&_h3]:my-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-foreground [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:bg-muted [&_th]:p-2 [&_th]:text-left [&_td]:border [&_td]:p-2 [&_img]:my-3 [&_img]:h-auto [&_img]:max-w-full"
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    );
  }

  return (
    <div className="mt-6 leading-relaxed text-muted-foreground">
      {description.split(/\r?\n/).map((line, index) => {
        const match = line.match(
          /^\s*(Brand|Model|Material|Weight|Color|Colour|Application):\s*(.*)$/i,
        );

        if (!line.trim()) {
          return <span key={index} className="block h-2" />;
        }

        if (match) {
          const isColour = /^(color|colour)$/i.test(match[1] ?? "");

          return (
            <span key={index} className="block">
              <strong className="font-bold text-foreground">{match[1]}:</strong>{" "}
              {isColour ? colour || match[2] : match[2]}
            </span>
          );
        }

        return (
          <span key={index} className="block">
            {line}
          </span>
        );
      })}
    </div>
  );
}
