terraform {
  required_version = "~> 1.17"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75"
    }
  }
  backend "s3" {
    bucket       = "volan-prod-terraform-state"
    key          = "foundation.tfstate"
    region       = "eu-central-1"
    use_lockfile = true # two runs at once cannot break the state
  }
}

provider "aws" {
  region = "eu-central-1"
  default_tags {
    tags = { project = "volan", environment = "prod", module = "foundation" }
  }
}

module "foundation" {
  source      = "../../../modules/foundation"
  environment = "prod"
  repository  = "UseYourActive/volan"
}

output "roles" {
  value = module.foundation.roles
}
