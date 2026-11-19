import {
  ArgumentsHost,
  ExceptionFilter,
  Catch,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { Response } from "express";

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      console.log("Exception inception: ", exception.message);

      response.status(status);
      response.json({ message: exception.message, statusCode: status, error: exception.name });
    }
    else{
      response.status(500)
      response.json({message: "Internal server error", statusCode: 500, error: HttpStatus.INTERNAL_SERVER_ERROR})
    }
  }
}
