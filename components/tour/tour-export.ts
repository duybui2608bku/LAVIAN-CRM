import dayjs from "dayjs";
import type { TourGroup } from "@/components/tour/tour-data";
import { tourBill, tourCommission } from "@/lib/tours";
import type { DateRange } from "@/lib/date-presets";

export type TourExcelLabels = {
  technician: string;
  date: string;
  customer: string;
  service: string;
  bill: string;
  commission: string;
  subtotal: string;
  total: string;
  detail: (row: TourGroup["rows"][number]) => string;
};

/** Tải file Excel tour của khoảng ngày, gom theo KTV. exceljs được import động — không nằm trong bundle trang. */
export async function downloadTourExcel(groups: TourGroup[], { from, to }: DateRange, labels: TourExcelLabels) {
  const period = from === to ? from : `${from} ~ ${to}`; // tên sheet cấm / \ : ? * [ ]
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`Tour ${period}`, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: labels.technician, width: 24 },
    { header: labels.date, width: 14 },
    { header: labels.customer, width: 28 },
    { header: labels.service, width: 14 },
    { header: labels.bill, width: 16, style: { numFmt: "#,##0" } },
    { header: labels.commission, width: 16, style: { numFmt: "#,##0" } },
  ];
  ws.getRow(1).font = { bold: true };

  const fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F0FB" } } as const;
  for (const g of groups) {
    for (const row of g.rows) {
      ws.addRow([
        g.technician.user_name,
        dayjs(row.tour_date).format("DD/MM/YYYY"),
        row.customer?.full_name ?? "",
        labels.detail(row),
        tourBill(row),
        tourCommission(row),
      ]);
    }
    const sub = ws.addRow([`${labels.subtotal} ${g.technician.user_name}`, `${g.rows.length}`, null, null, g.bill, g.commission]);
    sub.font = { bold: true };
    sub.eachCell((cell) => { cell.fill = fill; });
  }
  const count = groups.reduce((n, g) => n + g.rows.length, 0);
  const total = ws.addRow([
    labels.total, `${count}`, null, null,
    groups.reduce((n, g) => n + g.bill, 0),
    groups.reduce((n, g) => n + g.commission, 0),
  ]);
  total.font = { bold: true };

  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `tour-${from === to ? from : `${from}_${to}`}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
