from pydantic import BaseModel, ConfigDict


class JsonModel(BaseModel):
    # 禁止未知字段和隐式类型转换，避免用字符串分数或伪造的状态覆盖业务数据。
    model_config = ConfigDict(extra="forbid", strict=True)
