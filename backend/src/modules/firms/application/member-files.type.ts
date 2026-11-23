// backend/src/modules/firms/application/member-files.type.ts
import 'multer';

export interface MemberFiles {
  photo?: Express.Multer.File[];
  credentialScan?: Express.Multer.File[];
}
