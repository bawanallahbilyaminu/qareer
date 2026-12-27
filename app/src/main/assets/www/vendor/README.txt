pdf.min.js, pdf.worker.min.js: pdfjs-dist 3.11.174 legacy build. jspdf.umd.min.js: jspdf 4.2.1. pdf-lib.min.js: pdf-lib 1.17.1
  (joins the CV and the letter into one file). All rewritten for older phones with
  esbuild <file> --minify --charset=utf8 --target=chrome70
js/old.js is put in front of pdf.worker.min.js.
fflate.js: fflate. Licences are beside this file.

Ideas and some wording for job scoring, writing rules and form answers are adapted from ai-job-search
(https://github.com/ai-job-search-dev/ai-job-search), MIT licence: ai-job-search-LICENSE.txt

The browser that shows employers' pages: GeckoView by Mozilla, MPL 2.0: geckoview-LICENSE.txt
