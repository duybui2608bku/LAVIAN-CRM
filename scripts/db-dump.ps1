# Sao lưu DB trước khi chạy migration: schema + dữ liệu ra 1 file .dump NGOÀI repo (có dữ liệu khách, không commit).
#
# Cần: pg_dump bản 17 (winget install PostgreSQL.PostgreSQL.17) và chuỗi kết nối "Session pooler"
# (Supabase → Connect → Session pooler), đặt trong biến môi trường, KHÔNG ghi vào file:
#   $env:SUPABASE_DB_URL = 'postgresql://postgres.<ref>:<mật khẩu>@...:5432/postgres'
#   .\scripts\db-dump.ps1
# Khôi phục 1 bảng vào DB TRỐNG để kiểm: pg_restore -d <db trống> -t customers <file.dump>
param([string]$OutDir = (Join-Path $HOME "lavian-backup"))
$ErrorActionPreference = "Stop"

if (-not $env:SUPABASE_DB_URL) { throw "Chưa đặt SUPABASE_DB_URL (xem đầu file)." }
$pg = Get-Command pg_dump -ErrorAction SilentlyContinue
$exe = if ($pg) { $pg.Source } else { "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" }
if (-not (Test-Path $exe)) { throw "Chưa có pg_dump 17: winget install PostgreSQL.PostgreSQL.17" }

$repo = [IO.Path]::GetFullPath((Split-Path $PSScriptRoot -Parent)).TrimEnd("\") + "\"
$out = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutDir)
if (($out.TrimEnd("\") + "\").StartsWith($repo, [StringComparison]::OrdinalIgnoreCase)) { throw "Thư mục lưu phải nằm ngoài repo (repo công khai)." }
New-Item -ItemType Directory -Force $out | Out-Null

$file = Join-Path $out ("lavian-{0:yyyyMMdd-HHmm}.dump" -f (Get-Date))
# public = dữ liệu CRM, auth = tài khoản đăng nhập, storage = danh mục file (file ảnh không nằm trong DB).
& $exe --format=custom --no-owner --schema=public --schema=auth --schema=storage --file=$file $env:SUPABASE_DB_URL
if ($LASTEXITCODE -ne 0) { if (Test-Path $file) { Remove-Item $file }; throw "pg_dump lỗi (mã $LASTEXITCODE), chưa có bản sao lưu." }
"Đã lưu {0} ({1:N1} MB)" -f $file, ((Get-Item $file).Length / 1MB)
