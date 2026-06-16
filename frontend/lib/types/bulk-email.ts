export type AnyRecord = Record<string, any>;

export type SmtpConfig = {
  id?: string;
  configId?: string;
  name?: string;
  host?: string;
  port?: number;
  secure?: boolean;
  username?: string;
  fromEmail?: string;
  isDefault?: boolean;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
};

export type DashboardData = {
  [key: string]: any;
};

export type ReportItem = {
  id?: string;
  [key: string]: any;
};

export type ScheduledJob = {
  id?: string;
  [key: string]: any;
};

export type BatchStatus = {
  [key: string]: any;
};