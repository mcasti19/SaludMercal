<?php

namespace App\Services;

use RuntimeException;
use ZipArchive;

/**
 * Dependency-free native OpenXML (.xlsx) workbook writer using PHP's ZipArchive.
 */
class XlsxReportWriter
{
    private const NS_MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

    private const NS_REL_DOC = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

    private const NS_REL_PKG = 'http://schemas.openxmlformats.org/package/2006/relationships';

    /**
     * Builds an .xlsx file in memory and returns its binary contents.
     *
     * @param  list<array{name: string, rows: list<list<int|float|string|null>>, boldRows?: list<int>}>  $sheets
     */
    public function build(array $sheets): string
    {
        $tmpPath = tempnam(sys_get_temp_dir(), 'xlsx_');
        if ($tmpPath === false) {
            throw new RuntimeException('Unable to allocate temporary file for Excel export.');
        }

        $zip = new ZipArchive;
        if ($zip->open($tmpPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            @unlink($tmpPath);
            throw new RuntimeException('Unable to initialize ZipArchive for Excel export.');
        }

        try {
            $zip->addFromString('[Content_Types].xml', $this->contentTypesXml(count($sheets)));
            $zip->addFromString('_rels/.rels', $this->rootRelsXml());
            $zip->addFromString('xl/workbook.xml', $this->workbookXml($sheets));
            $zip->addFromString('xl/_rels/workbook.xml.rels', $this->workbookRelsXml(count($sheets)));
            $zip->addFromString('xl/styles.xml', $this->stylesXml());

            foreach ($sheets as $index => $sheet) {
                $sheetNumber = $index + 1;
                $zip->addFromString(
                    "xl/worksheets/sheet{$sheetNumber}.xml",
                    $this->sheetXml($sheet['rows'], $sheet['boldRows'] ?? [])
                );
            }

            $zip->close();

            $binary = file_get_contents($tmpPath);
            if ($binary === false) {
                throw new RuntimeException('Unable to read generated Excel archive.');
            }

            return $binary;
        } finally {
            @unlink($tmpPath);
        }
    }

    private function contentTypesXml(int $sheetCount): string
    {
        $overrides = '';
        for ($i = 1; $i <= $sheetCount; $i++) {
            $overrides .= '<Override PartName="/xl/worksheets/sheet'.$i.'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
        }

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            .'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            .$overrides
            .'</Types>';
    }

    private function rootRelsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="'.self::NS_REL_PKG.'">'
            .'<Relationship Id="rId1" Type="'.self::NS_REL_DOC.'/officeDocument" Target="xl/workbook.xml"/>'
            .'</Relationships>';
    }

    /** @param list<array{name: string}> $sheets */
    private function workbookXml(array $sheets): string
    {
        $items = '';
        foreach ($sheets as $index => $sheet) {
            $id = $index + 1;
            $safeName = $this->escapeXml($this->sanitizeSheetName($sheet['name'], $id));
            $items .= '<sheet name="'.$safeName.'" sheetId="'.$id.'" r:id="rId'.$id.'"/>';
        }

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<workbook xmlns="'.self::NS_MAIN.'" xmlns:r="'.self::NS_REL_DOC.'">'
            .'<sheets>'.$items.'</sheets>'
            .'</workbook>';
    }

    private function workbookRelsXml(int $sheetCount): string
    {
        $rels = '';
        for ($i = 1; $i <= $sheetCount; $i++) {
            $rels .= '<Relationship Id="rId'.$i.'" Type="'.self::NS_REL_DOC.'/worksheet" Target="worksheets/sheet'.$i.'.xml"/>';
        }
        $stylesId = $sheetCount + 1;
        $rels .= '<Relationship Id="rId'.$stylesId.'" Type="'.self::NS_REL_DOC.'/styles" Target="styles.xml"/>';

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="'.self::NS_REL_PKG.'">'
            .$rels
            .'</Relationships>';
    }

    private function stylesXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<styleSheet xmlns="'.self::NS_MAIN.'">'
            .'<fonts count="2">'
            .'<font><sz val="11"/><name val="Calibri"/></font>'
            .'<font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>'
            .'</fonts>'
            .'<fills count="3">'
            .'<fill><patternFill patternType="none"/></fill>'
            .'<fill><patternFill patternType="gray125"/></fill>'
            .'<fill><patternFill patternType="solid"><fgColor rgb="FFE0F2FE"/></patternFill></fill>'
            .'</fills>'
            .'<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
            .'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            .'<cellXfs count="2">'
            .'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            .'<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
            .'</cellXfs>'
            .'</styleSheet>';
    }

    /**
     * @param  list<list<int|float|string|null>>  $rows
     * @param  list<int>  $boldRows  0-based row indices styled as headers
     */
    private function sheetXml(array $rows, array $boldRows): string
    {
        $boldLookup = array_flip($boldRows);
        $maxCols = 1;
        foreach ($rows as $row) {
            $maxCols = max($maxCols, count($row));
        }

        $colsXml = '<cols>';
        for ($c = 1; $c <= $maxCols; $c++) {
            $colsXml .= '<col min="'.$c.'" max="'.$c.'" width="22" bestFit="1"/>';
        }
        $colsXml .= '</cols>';

        $body = '';
        foreach ($rows as $rIdx => $row) {
            $rowNumber = $rIdx + 1;
            $styleAttr = isset($boldLookup[$rIdx]) ? ' s="1"' : '';
            $cells = '';

            foreach ($row as $cIdx => $value) {
                if ($value === null || $value === '') {
                    continue;
                }

                $ref = $this->columnLetters($cIdx + 1).$rowNumber;
                if (is_int($value) || is_float($value)) {
                    $cells .= '<c r="'.$ref.'"'.$styleAttr.'><v>'.$value.'</v></c>';
                } else {
                    $safe = $this->escapeXml($this->neutralizeFormula((string) $value));
                    $cells .= '<c r="'.$ref.'" t="inlineStr"'.$styleAttr.'><is><t xml:space="preserve">'.$safe.'</t></is></c>';
                }
            }

            $body .= '<row r="'.$rowNumber.'">'.$cells.'</row>';
        }

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<worksheet xmlns="'.self::NS_MAIN.'">'
            .$colsXml
            .'<sheetData>'.$body.'</sheetData>'
            .'</worksheet>';
    }

    private function columnLetters(int $index): string
    {
        $letters = '';
        while ($index > 0) {
            $remainder = ($index - 1) % 26;
            $letters = chr(65 + $remainder).$letters;
            $index = intdiv($index - 1, 26);
        }

        return $letters;
    }

    private function sanitizeSheetName(string $name, int $fallbackIndex): string
    {
        $cleaned = preg_replace('/[:\\\\\/?*\[\]]/', '', $name) ?: "Hoja {$fallbackIndex}";

        return mb_substr(trim($cleaned), 0, 31);
    }

    private function neutralizeFormula(string $value): string
    {
        return $value !== '' && str_contains("=+-@\t\r", $value[0]) ? "'".$value : $value;
    }

    private function escapeXml(string $value): string
    {
        return htmlspecialchars($value, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }
}
