// Ngày lễ Indonesia hiện trên Lịch nghỉ. Nguồn: SKB 3 Menteri (nghị định chung 3 bộ), công bố khoảng tháng 9 mỗi năm
// cho năm sau → thêm năm mới vào đây. Tên lễ ở messages/*.json: `leave.holiday_<name>`.
// 2027: https://setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2027

export type HolidayName =
  | "new_year" | "isra_miraj" | "lunar_new_year" | "nyepi" | "idul_fitri" | "good_friday" | "easter" | "labour"
  | "ascension" | "idul_adha" | "vesak" | "pancasila" | "islamic_new_year" | "maulid" | "independence" | "christmas";

/** joint = nghỉ chung (cuti bersama): ngày nghỉ kèm lễ, công ty tư nhân tự quyết định có nghỉ hay không. */
export type Holiday = { name: HolidayName; joint?: true };

export const HOLIDAYS: Partial<Record<string, Holiday>> = {
  "2027-01-01": { name: "new_year" },
  "2027-01-05": { name: "isra_miraj" },
  "2027-02-05": { name: "lunar_new_year", joint: true },
  "2027-02-06": { name: "lunar_new_year" },
  "2027-03-08": { name: "nyepi" },
  "2027-03-09": { name: "idul_fitri", joint: true },
  "2027-03-10": { name: "idul_fitri" },
  "2027-03-11": { name: "idul_fitri" },
  "2027-03-12": { name: "idul_fitri", joint: true },
  "2027-03-15": { name: "idul_fitri", joint: true },
  "2027-03-25": { name: "good_friday", joint: true },
  "2027-03-26": { name: "good_friday" },
  "2027-03-28": { name: "easter" },
  "2027-05-01": { name: "labour" },
  "2027-05-06": { name: "ascension" },
  "2027-05-17": { name: "idul_adha" },
  "2027-05-18": { name: "idul_adha", joint: true },
  "2027-05-19": { name: "vesak", joint: true },
  "2027-05-20": { name: "vesak" },
  "2027-06-01": { name: "pancasila" },
  "2027-06-06": { name: "islamic_new_year" },
  "2027-08-15": { name: "maulid" },
  "2027-08-17": { name: "independence" },
  "2027-12-24": { name: "christmas", joint: true },
  "2027-12-25": { name: "christmas" },
  "2027-12-26": { name: "isra_miraj" },
};
