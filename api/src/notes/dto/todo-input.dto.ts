import { ApiProperty } from "@nestjs/swagger";
import {
  IsBoolean,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateIf
} from "class-validator";
import { Trim } from "../../common/validation/transforms.js";

/** A date-time with seconds optional and `Z` or an offset (FR-NOTE-010); a date alone isn't one. */
const REMIND_AT =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * `POST /todos` and `PATCH /todos/{id}` body (API-TODO-002, API-TODO-003). `text` is optional here;
 * the create rejects a missing one in the service (D4).
 */
export class TodoInputDto {
  /** 1–500 chars after trimming; not `null`. */
  @ApiProperty({ type: String, minLength: 1, maxLength: 500, required: false })
  @ValidateIf((o: TodoInputDto) => o.text !== undefined)
  @Trim()
  @IsString()
  @Length(1, 500)
  text?: string;

  /** `true` ticks it off, `false` reopens it; not `null`. */
  @ApiProperty({ type: Boolean, required: false })
  @ValidateIf((o: TodoInputDto) => o.done !== undefined)
  @IsBoolean()
  done?: boolean;

  /** The reminder's instant (ISO 8601 with Z or an offset); `null` removes it; absent keeps it (FR-NOTE-010). */
  @ApiProperty({
    type: String,
    format: "date-time",
    nullable: true,
    required: false
  })
  @IsOptional()
  @Matches(REMIND_AT, { message: "must be a date and time with a time zone" })
  @IsISO8601({ strict: true })
  remindAt?: string | null;

  /** `true`: the reminder just alerted (sets `remindedAt` to now; not an edit); not `null`. */
  @ApiProperty({ type: Boolean, required: false })
  @ValidateIf((o: TodoInputDto) => o.reminded !== undefined)
  @IsBoolean()
  reminded?: boolean;

  @ApiProperty({
    type: String,
    format: "uuid",
    nullable: true,
    required: false
  })
  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @ApiProperty({
    type: String,
    format: "uuid",
    nullable: true,
    required: false
  })
  @IsOptional()
  @IsUUID()
  taskId?: string | null;
}
